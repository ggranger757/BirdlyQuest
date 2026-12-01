// Orbit engine (Skyring): three birds circle a sunseed; star gates sit on their orbits; tap as a beak crosses a star.
// Judgment is by time-to-centre, not raw angle, so every orbit is equally fair; the drawn arc always matches the window.
// Pure and headless. `max` is the score a flawless player would get on the same seed (computed by replaying the run
// with a perfect bot), so normalisation is exact per course.
import type { Difficulty, HudModel, InputFrame, RawRun, Sim, SimSetup } from '../types';
import { NO_INPUT } from '../types';
import { between, clamp, makeRng, type Rng } from '../rng';
import { levelRamp } from '../scoring';

export const VIEW = { w: 360, h: 480 } as const;
export const CENTER = { x: 180, y: 236 } as const;
export const ORBITS = [
  { r: 62, dir: 1, speed: 130 },   // inner: your bird, clockwise
  { r: 100, dir: -1, speed: 100 }, // middle: partner, counter-clockwise
  { r: 138, dir: 1, speed: 78 },   // outer: host's bird, clockwise
] as const;

export const ORBIT_TABLE: Record<Difficulty, { seconds: number; lead: number; perfect: number; good: number; indep: number | null; double: number | null; spacing: number }> = {
  // lead = longest a gate is shown before its star is crossed; windows are half-widths in seconds
  rookie: { seconds: 75, lead: 4.0, perfect: 0.081, good: 0.18, indep: null, double: 65, spacing: 0.75 },
  pro: { seconds: 75, lead: 3.2, perfect: 0.054, good: 0.132, indep: 45, double: 55, spacing: 0.6 },
  champion: { seconds: 75, lead: 2.6, perfect: 0.042, good: 0.102, indep: 30, double: 45, spacing: 0.5 },
};

export type Judge = 'perfect' | 'good' | 'miss';
export interface Gate {
  id: number; orbit: number; g0: number; vang: number; born: number; arrive: number;
  judged: Judge | null; at: number | null; dots: [number, number][]; moment: number | null; pair: boolean; saved?: boolean;
}
export type OrbitFx = { k: Judge | 'moment' | 'moment-clean' | 'token' | 'stray' | 'spawn'; orbit: number; angle: number; combo: number };

export interface OrbitState {
  t: number; seconds: number; birds: number[]; gates: Gate[]; nextId: number;
  combo: number; maxCombo: number; mult: number; raw: number;
  perfects: number; goods: number; misses: number; tokens: number; sinceMoment: number;
  moment: { id: number; left: number; perfects: number } | null; moments: number; cleanMoments: number; momentBonus: number;
  fx: OrbitFx[]; perfectWin: number; goodWin: number; ending: number; hitPct: number; done: boolean; speedMul: number;
}

/** angle (degrees, clockwise from +x) of a bird on orbit i at time t */
export const birdAngle = (i: number, t: number, speedMul: number) => (((-90 + ORBITS[i].dir * ORBITS[i].speed * speedMul * t) % 360) + 360) % 360;
export const gateAngle = (g: Gate, t: number) => (((g.g0 + g.vang * (t - g.born)) % 360) + 360) % 360;

export function createOrbit(setup: SimSetup, opts: { perfectBot?: boolean } = {}): Sim<OrbitState> {
  const sim = build(setup);
  if (opts.perfectBot) return sim;
  // replay the same seed with a flawless bot to find the ceiling for this course
  const ref = build({ ...setup, tokens: 0, assist: false });
  const step = 1 / 60;
  while (!ref.done()) ref.update(step, botInput(ref.state, step, 0));
  const ceiling = ref.state.raw;
  const res = sim.result;
  return { ...sim, result: () => ({ ...res(), max: Math.max(1, Math.round(ceiling * 0.96)) }), hud: () => ({ ...sim.hud(), score: Math.round((1000 * sim.state.raw) / Math.max(1, ceiling * 0.96)) }) };
}

function build(setup: SimSetup): Sim<OrbitState> {
  const r: Rng = makeRng(setup.seed);
  // the level ramp: by Lv50 birds circle 20% faster, windows are 22% tighter, stars come 25% closer together,
  // and stars that drift on their own and double stars arrive up to 15 s sooner (Rookie gets them from Lv25)
  const k = levelRamp(setup.level);
  const base = ORBIT_TABLE[setup.difficulty];
  const tab = {
    ...base, perfect: base.perfect * (1 - 0.22 * k), good: base.good * (1 - 0.22 * k), spacing: base.spacing * (1 - 0.25 * k),
    indep: base.indep != null ? base.indep - 15 * k : k >= 0.5 ? 70 - 20 * k : null,
    double: base.double != null ? base.double - 15 * k : null,
  };
  const sm = setup.tuning.speed * (1 + 0.2 * k);
  const winMul = setup.tuning.window / (setup.difficulty === 'rookie' ? 1.35 : setup.difficulty === 'champion' ? 0.8 : 1) * (setup.assist ? 1.4 : 1);
  const st: OrbitState = {
    t: 0, seconds: setup.seconds ?? tab.seconds, birds: [0, 0, 0], gates: [], nextId: 1, combo: 0, maxCombo: 0, mult: 1, raw: 0,
    perfects: 0, goods: 0, misses: 0, tokens: setup.tokens, sinceMoment: 0, moment: null, moments: 0, cleanMoments: 0, momentBonus: 0,
    fx: [], perfectWin: tab.perfect * winMul * (1 + setup.windowBonus + (setup.affinity ? 0.15 : 0)), goodWin: tab.good * winMul,
    ending: 0, hitPct: 0, done: false, speedMul: sm,
  };
  let lastArrive = 1.2; // first star arrives after a short grace

  const rel = (orbit: number, vang: number) => vang - ORBITS[orbit].dir * ORBITS[orbit].speed * sm; // deg/s

  function spawn(orbit: number, arrive: number, moment: number | null = null, pair = false) {
    const indep = tab.indep != null && st.t >= tab.indep && moment == null && r() < 0.5;
    let vang = indep ? (r() < 0.5 ? -1 : 1) * between(r, 18, 36) : 0;
    // the bird must not lap the gate before the real crossing
    if (Math.abs(rel(orbit, vang)) * (arrive - st.t) > 330) vang = 0;
    const at = birdAngle(orbit, arrive, sm);
    const g0 = at - vang * (arrive - st.t);
    const n = 5 + Math.floor(r() * 3);
    const dots: [number, number][] = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + r() * 0.6, d = 12 + r() * 16;
      return [Math.cos(a) * d, Math.sin(a) * d];
    });
    st.gates.push({ id: st.nextId++, orbit, g0, vang, born: st.t, arrive, judged: null, at: null, dots, moment, pair });
    st.fx.push({ k: 'spawn', orbit, angle: g0, combo: st.combo });
    lastArrive = Math.max(lastArrive, arrive);
  }

  const maxLead = (orbit: number) => Math.min(tab.lead, 330 / Math.abs(rel(orbit, 0)));

  function schedule() {
    if (st.t >= st.seconds) return;
    const pending = st.gates.filter((g) => !g.judged);
    if (st.moment) return;
    if (st.sinceMoment >= 5) {
      if (pending.length) return; // let the sky clear, then the Moment
      // Constellation Moment: one star on every orbit, crossed in turn
      const id = st.nextId;
      st.moment = { id, left: 3, perfects: 0 };
      st.sinceMoment = 0;
      const order = [0, 1, 2].sort(() => r() - 0.5);
      order.forEach((o, k) => spawn(o, st.t + Math.min(maxLead(o), 1.3 + k * 0.7), id));
      return;
    }
    if (pending.length >= 2) return;
    if (pending.length === 1 && pending[0].arrive - st.t > 0.75) return;
    const dbl = tab.double != null && st.t >= tab.double && pending.length === 0 && r() < 0.45;
    if (dbl) {
      const a = st.t + between(r, 1.1, Math.min(maxLead(0), maxLead(2)));
      spawn(0, a, null, true); spawn(2, a + between(r, 0.12, 0.3), null, true);
      return;
    }
    const orbit = Math.floor(r() * 3);
    const earliest = Math.max(st.t + 1.0, lastArrive + tab.spacing / setup.tuning.density);
    const latest = Math.max(earliest + 0.01, st.t + maxLead(orbit));
    spawn(orbit, between(r, earliest, Math.min(latest, earliest + 1.2)));
  }

  function judge(g: Gate, j: Judge) {
    if (j === 'miss' && st.tokens > 0) { st.tokens--; g.saved = true; j = 'good'; st.fx.push({ k: 'token', orbit: g.orbit, angle: gateAngle(g, st.t), combo: st.combo }); }
    g.judged = j; g.at = st.t;
    if (j === 'miss') { st.misses++; st.combo = 0; }
    else {
      st.combo++; st.maxCombo = Math.max(st.maxCombo, st.combo);
      st.mult = Math.min(2, 1 + Math.floor(st.combo / 5) * 0.1); // gentle: one slip never erases a run
      st.raw += (j === 'perfect' ? 100 : 50) * st.mult;
      if (j === 'perfect') { st.perfects++; if (g.moment == null) st.sinceMoment++; } else st.goods++;
    }
    if (j === 'miss') st.mult = 1;
    st.fx.push({ k: j, orbit: g.orbit, angle: gateAngle(g, st.t), combo: st.combo });
    if (st.moment && g.moment === st.moment.id) {
      st.moment.left--; if (j === 'perfect') st.moment.perfects++;
      if (st.moment.left === 0) {
        const p = st.moment.perfects, bonus = [0, 50, 150, 300][p];
        st.raw += bonus; st.momentBonus += bonus; st.moments++;
        if (p === 3) st.cleanMoments++;
        st.fx.push({ k: p === 3 ? 'moment-clean' : 'moment', orbit: 1, angle: 0, combo: st.combo });
        st.moment = null;
      }
    }
  }

  function update(dt: number, input: InputFrame) {
    if (st.done) return;
    st.t += dt;
    for (let i = 0; i < 3; i++) st.birds[i] = birdAngle(i, st.t, sm);
    if (input.justDown) {
      let pool = st.gates.filter((g) => !g.judged);
      const pairs = pool.filter((g) => g.pair);
      if (pairs.length === 2 && input.side) pool = pairs.filter((g) => (input.side === 'left' ? g.orbit === 0 : g.orbit === 2));
      let best: Gate | null = null, be = Infinity;
      for (const g of pool) { const e = Math.abs(st.t - g.arrive); if (e < be) { be = e; best = g; } }
      if (best && be <= st.goodWin) judge(best, be <= st.perfectWin ? 'perfect' : 'good');
      else if (best && be <= 0.42) judge(best, 'miss');
      else st.fx.push({ k: 'stray', orbit: 0, angle: st.birds[0], combo: st.combo });
    }
    for (const g of st.gates) if (!g.judged && st.t - g.arrive > st.goodWin) judge(g, 'miss');
    schedule();
    // drop gates long gone
    if (st.gates.length > 24) st.gates = st.gates.filter((g) => !g.judged || st.t - (g.at ?? 0) < 1.2);
    if (st.t >= st.seconds && !st.gates.some((g) => !g.judged)) {
      if (st.ending === 0) {
        const total = st.perfects + st.goods + st.misses;
        st.hitPct = total ? (st.perfects + st.goods) / total : 0;
        if (st.hitPct >= 0.7) st.raw += 200;
      }
      st.ending += dt;
      if (st.ending >= 1.0) st.done = true;
    }
  }

  return {
    state: st,
    update,
    done: () => st.done,
    hud: (): HudModel => ({ score: st.raw, progress: clamp(st.t / st.seconds, 0, 1), combo: st.combo, tokens: st.tokens }),
    result: (): RawRun => {
      const total = st.perfects + st.goods + st.misses;
      return {
        raw: Math.round(st.raw), max: Math.round(st.raw) || 1, perfects: st.perfects, misses: st.misses, maxCombo: st.maxCombo,
        rainbow: st.perfects >= 20 && st.misses === 0 && st.cleanMoments >= 3 && !st.gates.some((g) => g.saved),
        lines: [
          { label: 'Accuracy', value: `${total ? Math.round(((st.perfects + st.goods) / total) * 100) : 0}%` },
          { label: 'Perfect / good / miss', value: `${st.perfects} / ${st.goods} / ${st.misses}` },
          { label: 'Longest combo', value: String(st.maxCombo) },
          { label: 'Constellations', value: `${st.cleanMoments} clean of ${st.moments}` },
          { label: 'Constellation bonus', value: String(st.momentBonus) },
        ],
      };
    },
  };
}

/** A bot used for calibration and the ceiling replay. `err` is the timing error (s) it adds; 0 = flawless. */
export function botInput(st: OrbitState, dt: number, err: number, seed = 0): InputFrame {
  const pending = st.gates.filter((g) => !g.judged);
  for (const g of pending) {
    const u = makeRng(seed * 7919 + g.id)(); // one fixed error per gate
    const when = g.arrive + (err ? (u * 2 - 1) * err : 0);
    if (st.t < when && st.t + dt >= when) return { ...NO_INPUT, down: true, justDown: true, tap: true, side: g.orbit === 0 ? 'left' : 'right' };
  }
  return NO_INPUT;
}
