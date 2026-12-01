// Night Watch: something rustles in the dark. Drag to turn toward it; a focus ring breathes in and out around the
// sound. Tap to pounce when you're facing it and the ring is tightest. Early, late or wide pounces scare it off.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, hudOf, judge, lapses, pace, press, rawRun, tick, win, type Base, type GameDef } from '../sim';
import { between, clamp, makeRng } from '../rng';

export const OWL = { x: 180, y: 430 }, REACH = 250;
export interface Prey { id: number; ang: number; dist: number; born: number; cycle: number }
export interface NightState extends Base {
  face: number; lastX: number | null; prey: Prey | null; gap: number; bulls: number; tol: number; period: number; nextId: number; pounce: number;
}
/** 0 = ring at its tightest, 1 = widest */
export const ringPhase = (st: NightState, p: Prey) => Math.abs(Math.cos((Math.PI * (st.t - p.born)) / st.period));
export const preyXY = (p: Prey) => ({ x: OWL.x + Math.sin((p.ang * Math.PI) / 180) * p.dist, y: OWL.y - Math.cos((p.ang * Math.PI) / 180) * p.dist });

function create(setup: SimSetup): Sim<NightState> {
  const r = makeRng(setup.seed);
  const b = base(setup, 60);
  const sp = pace(setup), w = win(setup) * (setup.affinity ? 1.15 : 1);
  const st: NightState = { ...b, face: 0, lastX: null, prey: null, gap: 1.2, bulls: 0, tol: 11 * w, period: 1.5 / sp, nextId: 1, pounce: 0 };
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    st.pounce = Math.max(0, st.pounce - dt);
    // turning follows how far you drag (not where you touch), so a tap to pounce never swings your head
    if (inp.down) { if (inp.justDown || st.lastX == null) st.lastX = inp.x; else { st.face = clamp(st.face + (inp.x - st.lastX) * 200, -85, 85); st.lastX = inp.x; } }
    else st.lastX = null;
    if (!st.prey) {
      st.gap -= dt;
      if (st.gap <= 0 && st.t < st.seconds - 2) st.prey = { id: st.nextId++, ang: between(r, -70, 70), dist: between(r, 0.55, 1) * REACH, born: st.t, cycle: 0 };
      return;
    }
    const p = st.prey, pos = preyXY(p);
    if (inp.tap) {
      st.pounce = 0.35;
      const aim = Math.abs(st.face - p.ang), ring = ringPhase(st, p);
      const j = aim <= st.tol * 0.5 && ring <= 0.16 * w ? 'perfect' : aim <= st.tol && ring <= 0.36 * w ? 'good' : 'miss';
      const got = judge(st, j, { perfect: 150, good: 80 }, pos.x, pos.y, j === 'perfect' ? 'BULLSEYE!' : j === 'good' ? 'POUNCE!' : aim > st.tol ? 'WRONG WAY' : 'TOO SOON');
      if (j === 'perfect' && got === 'perfect') st.bulls++;
      st.prey = null; st.gap = between(r, 0.5, 1.1) / Math.sqrt(dense(setup));
      return;
    }
    if (st.t - p.born > st.period * 3.2) { judge(st, 'miss', { perfect: 0, good: 0 }, pos.x, pos.y, 'IT SLIPPED AWAY'); st.prey = null; st.gap = 0.6; }
  }
  return {
    state: st, update, done: () => st.done, hud: () => hudOf(st, { objective: `Bullseyes ${st.bulls}` }),
    result: () => rawRun(st, st.bulls >= 8 && st.misses === 0, [
      { label: 'Bullseyes', value: String(st.bulls) }, { label: 'Perfect / good / miss', value: `${st.perfects} / ${st.goods} / ${st.misses}` }, { label: 'Longest combo', value: String(st.maxCombo) },
    ]),
  };
}

export const def: GameDef<NightState> = {
  create,
  bot: (p, r) => {
    const away = lapses(p, r); let plan = -1, aim = 0, pid = -1, finger = -1;
    return (st, dt) => {
      if (away(dt) || !st.prey) return NO_INPUT;
      const pr = st.prey;
      if (pid !== pr.id) { pid = pr.id; aim = pr.ang + between(r, -1, 1) * p.err * 90; const k = 1 + Math.floor(p.react * 2.5); plan = pr.born + (k - 0.5) * st.period + between(r, -1, 1) * p.err * 1.4; } // the ring is tightest at half-periods
      if (st.t < plan && st.t + dt >= plan) { finger = -1; return press(0.5, 0.5); }
      if (finger < 0) { finger = 0.5; return NO_INPUT; }
      finger += clamp((aim - st.face) / 200, -0.02, 0.02);
      return { ...NO_INPUT, down: true, x: finger, y: 0.5 };
    };
  },
};
