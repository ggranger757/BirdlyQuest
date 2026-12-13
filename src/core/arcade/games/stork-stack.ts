// Stork Stack (v1.66, Waterside Cup): build a stork's nest stick by stick. Your bird swings each stick back and forth
// above the pile; tap to drop it. Whatever overhangs snaps off, so the top narrows; a dead-centre drop keeps the width
// (three in a row widen it again). Miss the pile entirely and the stick tumbles (streak over). If the top gets too
// thin, the storks start a fresh platform on top so the run never stalls.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, hudOf, judge, lapses, pace, press, rawRun, say, tick, win, type Base, type GameDef } from '../sim';
import { between, makeRng } from '../rng';

export interface Stick { x: number; w: number; tone: number }
export interface StackState extends Base {
  pile: Stick[];               // bottom → top (only the top ~14 are drawn)
  moving: { x: number; w: number; dir: 1 | -1; v: number; tone: number };
  falling: { x: number; w: number; y: number; vy: number; tone: number; trimmed: boolean }[];
  dropT: number;               // a short pause after each drop before the next stick swings in
  height: number; perfectRun: number; bestRun: number; fresh: number; misses: number; perfectW: number;
}
export const STICK_H = 14, BASE_W = 120, MIN_W = 26;

function create(setup: SimSetup): Sim<StackState> {
  const r = makeRng(setup.seed);
  const sp = pace(setup), w = win(setup), d = dense(setup);
  const width = Math.round(BASE_W * Math.min(1.2, Math.max(0.9, w)) * (setup.affinity ? 1.08 : 1));
  const st: StackState = {
    ...base(setup, 60), pile: [{ x: 180, w: width + 20, tone: 0 }], moving: { x: 40, w: width, dir: 1, v: 150 * sp, tone: 1 },
    falling: [], dropT: 0, height: 0, perfectRun: 0, bestRun: 0, fresh: 0, misses: 0, perfectW: 5 * Math.min(1.3, w),
  };
  say(st, 'Tap to drop the stick on the nest!', 2.6);
  const speedAt = () => 150 * sp * (1 + Math.min(1.1, st.height * 0.035)) * (0.9 + 0.1 * d);
  function next() {
    const top = st.pile[st.pile.length - 1];
    const from = r() < 0.5 ? 1 : -1;
    st.moving = { x: from > 0 ? 30 + top.w / 2 : 330 - top.w / 2, w: top.w, dir: from > 0 ? 1 : -1, v: speedAt(), tone: (st.pile.length + 1) % 4 };
  }
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    for (const f of st.falling) { f.vy += 900 * dt; f.y += f.vy * dt; }
    st.falling = st.falling.filter((f) => f.y < 700);
    if (st.dropT > 0) { st.dropT -= dt; if (st.dropT <= 0) next(); return; }
    const m = st.moving;
    m.x += m.dir * m.v * dt;
    const lo = m.w / 2 + 8, hi = 352 - m.w / 2;
    if (m.x < lo) { m.x = lo; m.dir = 1; } if (m.x > hi) { m.x = hi; m.dir = -1; }
    if (!inp.justDown) return;
    const top = st.pile[st.pile.length - 1];
    const off = m.x - top.x, overlap = top.w / 2 + m.w / 2 - Math.abs(off);
    if (overlap <= 0) {
      // missed the pile: the stick tumbles; the next one keeps the same width
      st.falling.push({ x: m.x, w: m.w, y: 0, vy: 0, tone: m.tone, trimmed: false });
      st.misses++; st.perfectRun = 0;
      judge(st, 'miss', { perfect: 0, good: 0 }, m.x, 0, 'TUMBLE!');
      st.dropT = 0.45; return;
    }
    st.height++;
    if (Math.abs(off) <= st.perfectW) {
      // dead centre: no trimming, and every third perfect in a row widens the stick again
      st.perfectRun++; st.bestRun = Math.max(st.bestRun, st.perfectRun);
      const grow = st.perfectRun % 3 === 0 ? 10 : 0;
      st.pile.push({ x: top.x, w: Math.min(BASE_W + 20, m.w + grow), tone: m.tone });
      judge(st, 'perfect', { perfect: 30 + Math.min(30, st.height), good: 0 }, top.x, 0, grow ? 'PERFECT! WIDER' : st.perfectRun >= 3 ? `PERFECT ×${st.perfectRun}` : 'PERFECT!');
    } else {
      st.perfectRun = 0;
      const left = Math.max(top.x - top.w / 2, m.x - m.w / 2), right = Math.min(top.x + top.w / 2, m.x + m.w / 2);
      const cut = m.w - (right - left);
      st.pile.push({ x: (left + right) / 2, w: right - left, tone: m.tone });
      // the overhang snaps off and falls
      const cx = off > 0 ? right + cut / 2 : left - cut / 2;
      st.falling.push({ x: cx, w: cut, y: 0, vy: -40, tone: m.tone, trimmed: true });
      judge(st, 'good', { perfect: 0, good: 12 + Math.min(20, st.height) * (right - left) / m.w }, (left + right) / 2, 0);
    }
    if (st.pile[st.pile.length - 1].w < MIN_W) {
      // too thin to build on: the storks lay a fresh platform on top
      st.fresh++; st.pile.push({ x: 180, w: BASE_W, tone: 0 });
      say(st, 'Fresh platform! Keep building.', 1.6);
    }
    if (st.pile.length > 200) st.pile.splice(0, st.pile.length - 200);
    st.dropT = 0.22;
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: `Height ${st.height} · perfect run ${st.perfectRun}` }),
    result: () => rawRun(st, st.height >= 30 && st.bestRun >= 10, [
      { label: 'Sticks stacked', value: String(st.height) }, { label: 'Best perfect run', value: String(st.bestRun) }, { label: 'Tumbles', value: String(st.misses) },
    ]),
  };
}

export const def: GameDef<StackState> = {
  create,
  factor: 0.56,   // the flawless bot lands every stick dead-centre, which no person does
  // the bot taps as the stick lines up with the top of the pile, leading it by its reaction time (with error)
  bot: (p, r) => {
    const away = lapses(p, r); let aimErr = 0, armed = false;
    return (st, dt) => {
      if (away(dt) || st.dropT > 0) { armed = false; return NO_INPUT; }
      const m = st.moving, top = st.pile[st.pile.length - 1];
      if (!armed) { armed = true; aimErr = between(r, -1, 1) * p.err * 90; }
      // where the stick will be after the player's reaction delay
      const lead = m.x + m.dir * m.v * p.react * 0.35;
      if (Math.abs(lead - (top.x + aimErr)) <= m.v * dt * 0.6 + 0.5) { armed = false; return press(0.5, 0.5); }
      return NO_INPUT;
    };
  },
};
