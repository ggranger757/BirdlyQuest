// Kingfisher Dive (v1.66, Waterside Cup): your bird hovers back and forth above a pond while fish swim below. Tap to
// plunge straight down; the fish keep swimming while you fall, so you lead them. Catch = points by fish (golden ones
// are rare and rich); an empty dive ends your streak.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, hudOf, judge, lapses, pace, press, rawRun, say, tick, win, type Base, type GameDef } from '../sim';
import { between, makeRng } from '../rng';

export type FishKind = 'minnow' | 'perch' | 'trout' | 'golden';
export interface Fish { id: number; kind: FishKind; x: number; y: number; vx: number; phase: number; done: boolean }
export interface DiveState extends Base {
  fish: Fish[]; spawnT: number; caught: number; empty: number;
  hover: { x: number; v: number };                       // where your bird hovers
  dive: { x: number; y: number; phase: 'down' | 'up'; got: Fish | null } | null;
  reach: number;
}
export const SURFACE = 210, HOVER_Y = 118, FLOOR = 440, DIVE_V = 820, RISE_V = 520;
export const FISH_PTS: Record<FishKind, { perfect: number; good: number }> = {
  minnow: { perfect: 24, good: 15 }, perch: { perfect: 34, good: 22 }, trout: { perfect: 48, good: 30 }, golden: { perfect: 110, good: 70 },
};
const FISH_V: Record<FishKind, number> = { minnow: 95, perch: 70, trout: 55, golden: 130 };

function create(setup: SimSetup): Sim<DiveState> {
  const r = makeRng(setup.seed);
  const sp = pace(setup), w = win(setup), d = dense(setup);
  const st: DiveState = {
    ...base(setup, 60), fish: [], spawnT: 0.2, caught: 0, empty: 0,
    hover: { x: 180, v: 95 * sp }, dive: null, reach: 22 * Math.min(1.35, Math.max(0.85, w)) * (setup.affinity ? 1.15 : 1),
  };
  let id = 1;
  say(st, 'Tap to dive. Lead the fish!', 2.6);
  function spawn() {
    const roll = r(), t = st.t / st.seconds;
    const kind: FishKind = roll < 0.06 ? 'golden' : roll < 0.4 ? 'minnow' : roll < 0.72 ? 'perch' : 'trout';
    const left = r() < 0.5, v = FISH_V[kind] * sp * between(r, 0.85, 1.15) * (1 + 0.25 * t);
    st.fish.push({ id: id++, kind, x: left ? -20 : 380, y: between(r, SURFACE + 40, FLOOR - 20), vx: left ? v : -v, phase: r() * 6.3, done: false });
  }
  for (let i = 0; i < 3; i++) { spawn(); st.fish[i].x = between(r, 60, 300); }

  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    // the hover drifts back and forth, a little faster through the run
    const hv = st.hover.v * (1 + 0.3 * (st.t / st.seconds));
    st.hover.x += Math.sign(st.hover.v) * hv * dt;
    if (st.hover.x < 40) { st.hover.x = 40; st.hover.v = Math.abs(st.hover.v); }
    if (st.hover.x > 320) { st.hover.x = 320; st.hover.v = -Math.abs(st.hover.v); }
    st.spawnT -= dt;
    if (st.spawnT <= 0 && st.fish.filter((f) => !f.done).length < 7) { spawn(); st.spawnT = between(r, 0.7, 1.2) / d; }
    for (const f of st.fish) {
      if (f.done) continue;
      f.phase += dt * 3; f.x += f.vx * dt; f.y += Math.sin(f.phase) * 10 * dt;
      if (f.x < -40 || f.x > 400) f.done = true;
    }
    const dv = st.dive;
    if (dv) {
      if (dv.phase === 'down') {
        dv.y += DIVE_V * dt;
        if (dv.y > SURFACE && !dv.got) {
          // the first fish under the beak is caught
          const hit = st.fish.filter((f) => !f.done && Math.abs(f.x - dv.x) <= st.reach && Math.abs(f.y - dv.y) <= 18).sort((a, b) => Math.abs(a.x - dv.x) - Math.abs(b.x - dv.x))[0];
          if (hit) {
            hit.done = true; dv.got = hit; st.caught++; dv.phase = 'up';
            judge(st, Math.abs(hit.x - dv.x) <= st.reach * 0.45 ? 'perfect' : 'good', FISH_PTS[hit.kind], dv.x, dv.y - 20, hit.kind === 'golden' ? 'GOLDEN!' : 'SPLASH! GOT ONE');
          }
        }
        if (dv.y >= FLOOR && dv.phase === 'down') {
          dv.phase = 'up'; st.empty++;
          judge(st, 'miss', { perfect: 0, good: 0 }, dv.x, SURFACE + 20, 'EMPTY BEAK');
        }
      } else {
        dv.y -= RISE_V * dt;
        if (dv.y <= HOVER_Y) { st.dive = null; st.hover.x = dv.x; }
      }
    } else if (inp.justDown) {
      st.dive = { x: st.hover.x, y: HOVER_Y, phase: 'down', got: null };
      st.fx.push({ k: 'boost', x: st.hover.x, y: HOVER_Y });
    }
    if (st.fish.length > 40) st.fish = st.fish.filter((f) => !f.done);
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: `Fish ${st.caught} · tap to dive` }),
    result: () => rawRun(st, st.caught >= 15 && st.empty === 0, [
      { label: 'Fish caught', value: String(st.caught) }, { label: 'Empty dives', value: String(st.empty) }, { label: 'Best streak', value: String(st.maxCombo) },
    ]),
  };
}

/** Where a fish will be when a dive from the hover now reaches its depth. */
export function leadX(st: DiveState, f: Fish) { return f.x + f.vx * ((f.y - HOVER_Y) / DIVE_V); }

export const def: GameDef<DiveState> = {
  create,
  // the bot dives when a fish will be under the beak by the time it gets there (worth more fish first)
  bot: (p, r) => {
    const away = lapses(p, r); let wait = 0, slack = 0;
    return (st, dt) => {
      if (away(dt) || st.dive) return NO_INPUT;
      wait -= dt; if (wait > 0) return NO_INPUT;
      const tol = st.reach * (0.4 + p.err * 3);
      const order = { golden: 0, trout: 1, perch: 2, minnow: 3 } as const;
      const cand = st.fish.filter((f) => !f.done && f.x > 0 && f.x < 360).sort((a, b) => order[a.kind] - order[b.kind]);
      for (const f of cand) {
        if (Math.abs(leadX(st, f) - st.hover.x) <= tol + slack) {
          wait = p.react * 1.5 + between(r, 0, p.react); slack = 0;
          return press(st.hover.x / 360, 0.5);   // a less precise player accepts a looser lead (tol grows with err)
        }
      }
      slack += dt * p.err * 40;   // an impatient player eventually dives anyway
      if (slack > 30) { slack = 0; wait = p.react * 2; return press(st.hover.x / 360, 0.5); }
      return NO_INPUT;
    };
  },
};
