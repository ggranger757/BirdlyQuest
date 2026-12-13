// Flycatcher (v1.60, replaces Nest & Nook): insects zip across the meadow. Tap one and your bird darts out to snap it.
// Don't tap the bees. Catches build your streak; a bee or a tap on empty air ends it. Bugs that get away just score nothing. One action, nothing to learn: what you see is what you tap.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, hudOf, judge, lapses, pace, press, rawRun, say, tick, win, type Base, type GameDef } from '../sim';
import { between, makeRng } from '../rng';

export type BugKind = 'fly' | 'beetle' | 'moth' | 'dragonfly' | 'bee';
export interface Bug { id: number; kind: BugKind; x: number; y: number; vx: number; vy: number; phase: number; age: number; done: boolean; caught: boolean }
export interface FlyState extends Base {
  bugs: Bug[]; spawnT: number; caught: number; stung: number; escaped: number; whiffs: number;
  reach: number; forgive: number;
  dart: { x: number; y: number; t: number } | null;   // the bird's swoop to the last catch (drawing only)
}
export const PERCH = { x: 56, y: 404 };          // where your bird waits between catches
export const SKY = { top: 70, bottom: 340 };     // bugs fly in this band
export const POINTS: Record<Exclude<BugKind, 'bee'>, { perfect: number; good: number }> = {
  fly: { perfect: 22, good: 14 }, beetle: { perfect: 26, good: 16 }, moth: { perfect: 30, good: 18 }, dragonfly: { perfect: 70, good: 45 },
};
const SPEED: Record<BugKind, number> = { fly: 112, beetle: 86, moth: 72, dragonfly: 175, bee: 92 };
/** Quick snaps pay more: up to ×1.5 for a bug caught the moment it appears, falling to ×1 after 1.4 s. */
export const quick = (age: number) => 1 + 0.5 * Math.max(0, 1 - age / 1.4);

function create(setup: SimSetup): Sim<FlyState> {
  const r = makeRng(setup.seed);
  const b = base(setup, 70);   // v1.65: 45 s felt over too soon
  const sp = pace(setup), d = dense(setup), w = win(setup);
  // the tap radius: generous at the start, a little tighter by Lv50 (win() shrinks); Assist widens it
  const st: FlyState = { ...b, bugs: [], spawnT: 0.6, caught: 0, stung: 0, escaped: 0, whiffs: 0, reach: 34 * Math.min(1.45, Math.max(0.8, w)), forgive: setup.affinity ? 1 : 0, dart: null };
  let id = 1;
  const beeShare = 0.12;                           // grows to 0.17 by the end of the run
  say(st, 'Tap the bugs. Leave the bees!', 2.6);

  function spawn() {
    const t = st.t / st.seconds;
    const roll = r();
    const bee = beeShare + 0.05 * t;
    const kind: BugKind = roll < bee ? 'bee' : roll < bee + 0.07 ? 'dragonfly' : roll < 0.55 ? 'fly' : roll < 0.78 ? 'beetle' : 'moth';
    const fromLeft = r() < 0.5;
    const v = SPEED[kind] * sp * between(r, 0.85, 1.2);
    const y = between(r, SKY.top + 10, SKY.bottom - 10);
    st.bugs.push({ id: id++, kind, x: fromLeft ? -16 : 376, y, vx: fromLeft ? v : -v, vy: between(r, -18, 18), phase: r() * 6.28, age: 0, done: false, caught: false });
  }

  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    if (st.dart) { st.dart.t += dt; if (st.dart.t > 0.5) st.dart = null; }
    // spawns speed up through the run and with trainer level
    st.spawnT -= dt;
    const alive = st.bugs.filter((x) => !x.done).length;
    if (st.spawnT <= 0 && st.t < st.seconds - 1.5 && alive < 9) {
      spawn();
      st.spawnT = between(r, 0.3, 0.56) / (d * (1 + 0.6 * (st.t / st.seconds)));
    }
    for (const g of st.bugs) {
      if (g.done) continue;
      g.age += dt;
      const wob = g.kind === 'moth' ? 46 : g.kind === 'fly' ? 26 : g.kind === 'dragonfly' ? 8 : g.kind === 'bee' ? 20 : 12;
      g.phase += dt * (g.kind === 'moth' ? 5 : g.kind === 'fly' ? 9 : 4);
      g.x += g.vx * dt;
      g.y += (g.vy + Math.cos(g.phase) * wob) * dt;
      if (g.y < SKY.top) g.vy = Math.abs(g.vy); if (g.y > SKY.bottom) g.vy = -Math.abs(g.vy);
      // dragonflies hover for a beat now and then
      if (g.kind === 'dragonfly' && Math.sin(g.phase * 0.7) > 0.93) g.x -= g.vx * dt * 0.85;
      if (g.x < -30 || g.x > 390) {
        g.done = true;
        // a bug that gets away just scores nothing; only a bee or a tap on empty air ends your streak
        if (g.kind !== 'bee') st.escaped++;
      }
    }
    if (inp.justDown) {
      const tx = inp.x * 360, ty = inp.y * 480;
      // the nearest bug within reach; a real bug beats a bee when both are under your finger
      const near = st.bugs.filter((g) => !g.done && Math.hypot(g.x - tx, g.y - ty) <= st.reach)
        .sort((a, c) => (a.kind === 'bee' ? 1 : 0) - (c.kind === 'bee' ? 1 : 0) || Math.hypot(a.x - tx, a.y - ty) - Math.hypot(c.x - tx, c.y - ty));
      const g = near[0];
      if (!g) { st.whiffs++; if (st.combo > 0) st.fx.push({ k: 'miss', x: tx, y: ty, text: 'WHIFF' }); st.combo = 0; }
      else if (g.kind === 'bee') {
        g.done = true;
        if (st.forgive > 0) { st.forgive--; st.fx.push({ k: 'token', x: g.x, y: g.y, text: 'DODGED' }); }
        else { st.stung++; judge(st, 'miss', { perfect: 0, good: 0 }, g.x, g.y, 'OUCH! A BEE'); }
      } else {
        g.done = true; g.caught = true; st.caught++;
        const dist = Math.hypot(g.x - tx, g.y - ty);
        const q = quick(g.age), pts = POINTS[g.kind];
        judge(st, dist < st.reach * 0.5 ? 'perfect' : 'good', { perfect: pts.perfect * q, good: pts.good * q }, g.x, g.y, g.kind === 'dragonfly' ? 'DRAGONFLY!' : q > 1.3 ? 'QUICK SNAP!' : 'SNAP!');
        st.dart = { x: g.x, y: g.y, t: 0 };
      }
    }
    if (st.bugs.length > 40) st.bugs = st.bugs.filter((x) => !x.done);
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: `Bugs ${st.caught} · tap them, not the bees` }),
    result: () => rawRun(st, st.caught >= 40 && st.stung === 0, [
      { label: 'Bugs caught', value: String(st.caught) }, { label: 'Bees tapped', value: String(st.stung) },
      { label: 'Got away', value: String(st.escaped) }, { label: 'Longest streak', value: String(st.maxCombo) },
    ]),
  };
}

export const def: GameDef<FlyState> = {
  create,
  // the bot taps the bug that will leave the screen soonest, leading it by its reaction time
  bot: (p, r) => {
    const away = lapses(p, r); let wait = 0;
    return (st, dt) => {
      if (away(dt)) return NO_INPUT;
      wait -= dt;
      if (wait > 0) return NO_INPUT;
      const live = st.bugs.filter((g) => !g.done && g.kind !== 'bee' && g.x > 4 && g.x < 356);
      if (!live.length) return NO_INPUT;
      const exit = (g: Bug) => (g.vx > 0 ? 376 - g.x : g.x + 16) / Math.abs(g.vx);
      const g = live.sort((a, c) => (c.kind === 'dragonfly' ? 1 : 0) - (a.kind === 'dragonfly' ? 1 : 0) || Math.min(exit(a), 1.2) - Math.min(exit(c), 1.2) || a.age - c.age)[0];
      // spotting a bug and lining up a tap on a moving target takes a person far longer than one 'decision'
      wait = 0.25 + p.react * 1.4 + between(r, 0, p.react * 0.5);
      const e = p.err * 110;
      return press((g.x + between(r, -e, e)) / 360, (g.y + between(r, -e, e)) / 480);
    };
  },
};
