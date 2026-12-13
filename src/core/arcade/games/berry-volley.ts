// Berry Volley (v1.62, replaces Egg Roll): pong over the hedge. Your bird (bottom) and a rival (top) bat a berry back
// and forth. Drag left and right to move; where the berry hits your bird decides the angle it flies back. Every return
// scores, a berry the rival can't reach scores big, and a berry that gets past you ends your streak (a Second Wind
// saves it). Rallies get faster the longer they last.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, hudOf, judge, lapses, pace, rawRun, say, tick, win, type Base, type GameDef } from '../sim';
import { between, makeRng } from '../rng';

export const FIELD = { w: 360, h: 480, you: 432, foe: 64, left: 12, right: 348 };
export interface Paddle { x: number; w: number }
export interface VolleyState extends Base {
  ball: { x: number; y: number; vx: number; vy: number; speed: number; live: boolean };
  you: Paddle; foe: Paddle; foeAim: number; foeSpeed: number; foeErr: number; foeRead: boolean;
  serveT: number; serveTo: 'you' | 'foe'; rally: number; longest: number; won: number; lost: number; returns: number;
  hitFlash: { who: 'you' | 'foe'; t: number } | null;
}
const BASE_SPEED = 240, MAX_SPEED = 560, R = 7;

function create(setup: SimSetup): Sim<VolleyState> {
  const r = makeRng(setup.seed);
  const sp = pace(setup), w = win(setup), d = dense(setup);
  const ramp = Math.max(0, (d - 1) / 0.3);                 // 0 at Lv1, 1 at Lv50 (dense() tops out at +30%)
  const st: VolleyState = {
    ...base(setup, 70),   // v1.65: 50 s felt over too soon
    ball: { x: 180, y: 240, vx: 0, vy: 0, speed: BASE_SPEED * sp, live: false },
    you: { x: 180, w: Math.round(70 * Math.min(1.35, Math.max(0.85, w)) * (setup.affinity ? 1.15 : 1)) },
    foe: { x: 180, w: 66 }, foeAim: 180, foeSpeed: (205 + 60 * ramp) * sp, foeErr: 12 + 4 * ramp,
    foeRead: false, serveT: 1.1, serveTo: 'you', rally: 0, longest: 0, won: 0, lost: 0, returns: 0, hitFlash: null,
  };
  say(st, 'Drag to move. Bat the berry back!', 2.6);

  function serve() {
    const b = st.ball, a = between(r, -0.45, 0.45);
    b.x = 180; b.y = 240; b.speed = BASE_SPEED * sp; b.live = true; st.rally = 0;
    const dir = st.serveTo === 'you' ? 1 : -1;
    b.vx = Math.sin(a) * b.speed; b.vy = Math.cos(a) * b.speed * dir;
    st.foeAim = 180 + between(r, -st.foeErr, st.foeErr);
  }
  /** Send the berry back off a paddle: the further from the middle it hits, the sharper the angle. */
  function bounce(p: Paddle, up: boolean) {
    const b = st.ball, off = Math.max(-1, Math.min(1, (b.x - p.x) / (p.w / 2 + R)));
    b.speed = Math.min(MAX_SPEED * sp, b.speed * 1.06);
    const a = off * 1.05;                                   // up to ~60°
    b.vx = Math.sin(a) * b.speed; b.vy = Math.cos(a) * b.speed * (up ? -1 : 1);
    return off;
  }
  /** Where the berry will cross a given height, folding in the side-wall bounces. */
  const landX = (y: number) => {
    const b = st.ball; if (!b.vy) return b.x;
    const t = (y - b.y) / b.vy; if (t < 0) return b.x;
    const span = FIELD.right - FIELD.left - 2 * R; let x = b.x + b.vx * t - FIELD.left - R;
    x = ((x % (2 * span)) + 2 * span) % (2 * span); if (x > span) x = 2 * span - x;
    return x + FIELD.left + R;
  };

  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    if (st.hitFlash) { st.hitFlash.t -= dt; if (st.hitFlash.t <= 0) st.hitFlash = null; }
    // you: the bird slides toward your finger (fast, but not a teleport)
    if (inp.down) { const tx = inp.x * FIELD.w, max = 1100 * dt; st.you.x += Math.max(-max, Math.min(max, tx - st.you.x)); }
    st.you.x = Math.max(FIELD.left + st.you.w / 2, Math.min(FIELD.right - st.you.w / 2, st.you.x));
    const b = st.ball;
    if (!b.live) { st.serveT -= dt; if (st.serveT <= 0 && st.t < st.seconds - 1.2) serve(); return; }
    // the rival: re-reads the berry as it comes, with an aiming error that grows with speed
    // it reads each shot once, as it crosses the hedge: sharp, fast shots fool it more (that's how you win points)
    if (b.vy < 0 && b.y < 250 && !st.foeRead) {
      st.foeRead = true;
      const sharp = Math.abs(b.vx) / b.speed, fast = b.speed / (BASE_SPEED * sp);
      st.foeAim = landX(FIELD.foe + 10) + (r() < 0.5 ? -1 : 1) * st.foeErr * between(r, 0.3, 1) * (0.2 + 2.8 * sharp ** 1.5) * fast;
    } else if (b.vy > 0) { st.foeRead = false; st.foeAim += (180 - st.foeAim) * Math.min(1, dt * 1.5); }
    const fm = st.foeSpeed * dt; st.foe.x += Math.max(-fm, Math.min(fm, st.foeAim - st.foe.x));
    st.foe.x = Math.max(FIELD.left + st.foe.w / 2, Math.min(FIELD.right - st.foe.w / 2, st.foe.x));
    // move in small steps so a fast berry can't tunnel through a bird
    const steps = Math.ceil(b.speed * dt / 6);
    for (let i = 0; i < steps && b.live; i++) {
      const h = dt / steps;
      b.x += b.vx * h; b.y += b.vy * h;
      if (b.x < FIELD.left + R) { b.x = FIELD.left + R; b.vx = Math.abs(b.vx); }
      if (b.x > FIELD.right - R) { b.x = FIELD.right - R; b.vx = -Math.abs(b.vx); }
      // your bird
      if (b.vy > 0 && b.y + R >= FIELD.you - 6 && b.y < FIELD.you + 10) {
        if (Math.abs(b.x - st.you.x) <= st.you.w / 2 + R) {
          const off = Math.abs(bounce(st.you, true));
          st.rally++; st.returns++; st.longest = Math.max(st.longest, st.rally); st.hitFlash = { who: 'you', t: 0.15 };
          // a clean hit near the middle is a Perfect; an edge save is a Good (and a sharper angle)
          judge(st, off < 0.45 ? 'perfect' : 'good', { perfect: 10 + st.rally, good: 6 + st.rally / 2 }, b.x, FIELD.you - 18, st.rally >= 8 && st.rally % 4 === 0 ? `RALLY ${st.rally}!` : undefined);
          if (st.rally === 6) say(st, 'Long rally! It’s speeding up.', 1.6);
        }
      }
      if (b.y > FIELD.h + R) {
        // got past you: a Second Wind bats it back from the bottom edge instead
        const j = judge(st, 'miss', { perfect: 0, good: 0 }, Math.max(30, Math.min(330, b.x)), FIELD.you - 10, st.tokens > 0 ? 'SAVED!' : 'MISSED IT');
        if (j === 'miss') { st.lost++; b.live = false; st.serveT = 1.1; st.serveTo = 'you'; st.rally = 0; }
        else { b.y = FIELD.you - 12; b.x = Math.max(FIELD.left + R, Math.min(FIELD.right - R, b.x)); st.you.x = b.x; bounce(st.you, true); }
      }
      // the rival's bird
      if (b.live && b.vy < 0 && b.y - R <= FIELD.foe + 6 && b.y > FIELD.foe - 10 && Math.abs(b.x - st.foe.x) <= st.foe.w / 2 + R) {
        bounce(st.foe, false); st.hitFlash = { who: 'foe', t: 0.15 };
      }
      if (b.live && b.y < -R) {
        st.won++; b.live = false; st.serveT = 1.1; st.serveTo = 'foe';
        // a won point is a flat 140 (it still extends your streak, but isn't multiplied by it: keeps scores steady)
        st.combo++; st.maxCombo = Math.max(st.maxCombo, st.combo); st.perfects++; st.raw += 140;
        st.fx.push({ k: 'perfect', x: Math.max(40, Math.min(320, b.x)), y: 40, combo: st.combo, text: 'POINT!' });
        st.rally = 0;
      }
    }
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: `You ${st.won} – ${st.lost} Rival · rally ${st.rally}` }),
    result: () => rawRun(st, st.won >= 6 && st.lost === 0, [
      { label: 'Points won', value: `${st.won} – ${st.lost}` }, { label: 'Returns', value: String(st.returns) },
      { label: 'Longest rally', value: String(st.longest) }, { label: 'Best streak', value: String(st.maxCombo) },
    ]),
  };
}

export const def: GameDef<VolleyState> = {
  create,
  fixedMax: 1990,   // rallies are chaotic, so a flawless bot's score swings run to run; a fixed ceiling is fairer
  // the bot reads where the berry will land and slides there, aiming off-centre (sharper angles beat the rival)
  bot: (p, r) => {
    const away = lapses(p, r); let target = 180, seen = -1, lag = 0;
    return (st, dt) => {
      if (away(dt)) return NO_INPUT;
      const b = st.ball;
      if (b.live && b.vy > 0) {
        const id = Math.round(b.vx * 1000) ^ Math.round(b.speed);
        if (id !== seen) {
          seen = id; lag = p.react * 1.6;
          const t = (FIELD.you - b.y) / b.vy, span = FIELD.right - FIELD.left - 14;
          let x = b.x + b.vx * t - FIELD.left - 7; x = ((x % (2 * span)) + 2 * span) % (2 * span); if (x > span) x = 2 * span - x;
          // hit off the side of the bird that sends the berry away from the rival (bigger, cleaner angles with skill)
          const away = st.foe.x < 180 ? 1 : -1, off = 0.7 * Math.max(0.15, 1 - p.err * 5);
          const aim = -away * off * (st.you.w / 2 + 7);
          // judging a fast berry is harder: the error grows with its speed
          target = x + FIELD.left + 7 + aim + between(r, -1, 1) * p.err * 150 * (b.speed / 240) ** 1.4;
        }
      }
      if (lag > 0) { lag -= dt; return NO_INPUT; }
      return { ...NO_INPUT, down: true, x: target / FIELD.w, y: 0.9 };
    };
  },
};
