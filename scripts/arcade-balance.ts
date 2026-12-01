// Flight Circuit calibration harness. Plays every playable event with five bot profiles over many seeds and prints
// p10 / p50 / p90 / max of the final (difficulty-weighted) score. Fails if the average player's p50 leaves 350–650
// or the good player's p90 leaves 750–1000. Tune the game, not the test.
//   npx esbuild scripts/arcade-balance.ts --bundle --platform=node --outfile=/tmp/bal.js && node /tmp/bal.js [seeds]
import { GAME_BY_ID } from '../src/core/arcade/games';
import { scoreRun } from '../src/core/arcade/scoring';
import type { Difficulty, GameId, InputFrame, RawRun, Sim, SimSetup } from '../src/core/arcade/types';
import { NO_INPUT } from '../src/core/arcade/types';
import { makeRng } from '../src/core/arcade/rng';
import { createDash } from '../src/core/arcade/games/windward-dash';
import { createSkyring } from '../src/core/arcade/games/skyring';
import { laneAt, type RaceState } from '../src/core/arcade/engines/runner';
import type { OrbitState } from '../src/core/arcade/engines/orbit';

// err: timing error (s) for taps, or steering noise for flight; lapse: chance per second of a 0.5 s lapse
export const PROFILES = {
  novice: { err: 0.16, lapse: 0.3, react: 0.4 },
  average: { err: 0.11, lapse: 0.15, react: 0.25 },
  good: { err: 0.07, lapse: 0.06, react: 0.15 },
  expert: { err: 0.045, lapse: 0.02, react: 0.09 },
  perfect: { err: 0, lapse: 0, react: 0.05 },
} as const;
type Profile = keyof typeof PROFILES;

type Bot<S> = (st: S, dt: number, p: (typeof PROFILES)[Profile], r: () => number) => InputFrame;

const dashBot: Bot<RaceState> = (() => {
  let lapse = 0, aim = 0, aimT = 0;
  return (st, dt, p, r) => {
    if (st.t < dt * 1.5) { lapse = 0; aim = 0; aimT = 0; }
    if (lapse > 0) { lapse -= dt; return { ...NO_INPUT, down: st.held }; }
    if (r() < p.lapse * dt) lapse = 0.5;
    aimT -= dt; if (aimT <= 0) { aimT = p.react; aim = (r() * 2 - 1) * p.err * 600; }
    const ahead = laneAt(st.lane, st.x + st.speed * (0.12 + p.react * 0.5)) + aim;
    const down = st.y > ahead + 4 ? true : st.vy > 160 && st.y > ahead - 20;
    return { ...NO_INPUT, down, boost: st.charges > 0 && st.boostT <= 0 && r() < 0.5 };
  };
})();

const skyBot: Bot<OrbitState> = (() => {
  let lapse = 0;
  return (st, dt, p, r) => {
    if (st.t < dt * 1.5) lapse = 0;
    if (lapse > 0) { lapse -= dt; return NO_INPUT; }
    if (r() < p.lapse * dt) lapse = 0.5;
    for (const g of st.gates) {
      if (g.judged) continue;
      const u = makeRng(g.id * 7919 + Math.floor(p.err * 1000))();
      // a normal-ish timing error: sum of two uniforms
      const e = ((u + makeRng(g.id * 31 + 5)()) - 1) * p.err * 1.6;
      const when = g.arrive + e;
      if (st.t < when && st.t + dt >= when) return { ...NO_INPUT, down: true, justDown: true, tap: true, side: g.orbit === 0 ? 'left' : 'right' };
    }
    return NO_INPUT;
  };
})();

const MAKERS: Partial<Record<GameId, { make: (s: SimSetup) => Sim<any>; bot: Bot<any> }>> = {
  'windward-dash': { make: createDash, bot: dashBot },
  skyring: { make: createSkyring, bot: skyBot },
};

export function play(id: GameId, d: Difficulty, seed: number, profile: Profile): RawRun & { score: number } {
  const m = GAME_BY_ID[id], mk = MAKERS[id]!;
  const sim = mk.make({ difficulty: d, tuning: m.tuning[d], seed, tokens: 0, affinity: false, assist: false, windowBonus: 0, level: LEVEL });
  const r = makeRng(seed * 13 + profile.length);
  const dt = 1 / 60;
  let n = 0;
  while (!sim.done() && n++ < 60 * 200) sim.update(dt, mk.bot(sim.state, dt, PROFILES[profile], r));
  const res = sim.result();
  return { ...res, score: scoreRun({ raw: res.raw, max: res.max, difficulty: d }).score };
}

// LEVEL=50 to check the top of the level ramp (bands are enforced at Lv1, reported at other levels)
const LEVEL = Number((typeof process !== 'undefined' && process.env.LEVEL) || 1);
const pct = (xs: number[], q: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };

if (typeof process !== 'undefined' && process.argv[1]?.includes('bal')) {
  const seeds = Number(process.argv[2] ?? 60);
  let fail = false;
  for (const id of Object.keys(MAKERS) as GameId[]) {
    for (const d of ['rookie', 'pro', 'champion'] as Difficulty[]) {
      const rows: string[] = [];
      for (const p of Object.keys(PROFILES) as Profile[]) {
        const xs = Array.from({ length: seeds }, (_, i) => play(id, d, 1000 + i, p).score);
        const [p10, p50, p90, max] = [pct(xs, 0.1), pct(xs, 0.5), pct(xs, 0.9), Math.max(...xs)];
        rows.push(`${p.padEnd(8)} p10 ${String(p10).padStart(4)}  p50 ${String(p50).padStart(4)}  p90 ${String(p90).padStart(4)}  max ${String(max).padStart(4)}`);
        if (LEVEL === 1 && p === 'average' && (p50 < 350 || p50 > 650)) { fail = true; rows.push('   ^ average p50 outside 350–650'); }
        if (LEVEL === 1 && p === 'good' && (p90 < 750 || p90 > 1000)) { fail = true; rows.push('   ^ good p90 outside 750–1000'); }
      }
      console.log(`\n${id} · ${d}\n  ${rows.join('\n  ')}`);
    }
  }
  if (fail) { console.log('\nBALANCE: out of band'); process.exitCode = 1; } else console.log('\nBALANCE: ok');
}
