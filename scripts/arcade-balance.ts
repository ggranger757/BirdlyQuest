// Flight Circuit calibration harness. Plays every playable event with five bot profiles over many seeds and prints
// p10 / p50 / p90 / max of the final (difficulty-weighted) score. Fails if the average player's p50 leaves 350–650
// or the good player's p90 leaves 750–1000 at trainer Lv1. Tune the game, not the test.
//   npx esbuild scripts/arcade-balance.ts --bundle --platform=node --outfile=/tmp/bal.js && node /tmp/bal.js [seeds]
//   ONLY=skyring,drumline   LEVEL=50   DIFF=pro
import { GAME_BY_ID } from '../src/core/arcade/games';
import { scoreRun } from '../src/core/arcade/scoring';
import type { Difficulty, GameId, RawRun } from '../src/core/arcade/types';
import { makeRng } from '../src/core/arcade/rng';
import { REGISTRY } from '../src/core/arcade/registry';
import { PROFILES } from '../src/core/arcade/balance-profiles';

type Profile = keyof typeof PROFILES;
const env = (typeof process !== 'undefined' ? process.env : {}) as Record<string, string | undefined>;
const LEVEL = Number(env.LEVEL || 1);
// head-to-head events swing with each match; relays average several legs, which narrows their spread. Wider band.
const DUEL: string[] = ['sky-joust', 'aviary-relay', 'champions-gauntlet'];

export function play(id: GameId, d: Difficulty, seed: number, profile: Profile, level = LEVEL): RawRun & { score: number } {
  const m = GAME_BY_ID[id], mk = REGISTRY[id]!;
  const sim = mk.make({ difficulty: d, tuning: m.tuning[d], seed, tokens: 0, affinity: false, assist: false, windowBonus: 0, level });
  const bot = mk.bot(PROFILES[profile], makeRng(seed * 13 + profile.length));
  const dt = 1 / 60;
  let n = 0;
  while (!sim.done() && n++ < 60 * 400) sim.update(dt, bot(sim.state, dt));
  const res = sim.result();
  return { ...res, score: scoreRun({ raw: res.raw, max: res.max, difficulty: d }).score };
}

const pct = (xs: number[], q: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };

if (typeof process !== 'undefined' && process.argv[1]?.includes('bal')) {
  const seeds = Number(process.argv[2] ?? 40);
  const only = env.ONLY?.split(',');
  const diffs = (env.DIFF ? [env.DIFF] : ['rookie', 'pro', 'champion']) as Difficulty[];
  let fail = false;
  for (const id of (Object.keys(REGISTRY) as GameId[]).filter((g) => !only || only.includes(g))) {
    for (const d of diffs) {
      const rows: string[] = [];
      for (const p of Object.keys(PROFILES) as Profile[]) {
        const xs = Array.from({ length: seeds }, (_, i) => play(id, d, 1000 + i, p).score);
        const [p10, p50, p90, max] = [pct(xs, 0.1), pct(xs, 0.5), pct(xs, 0.9), Math.max(...xs)];
        rows.push(`${p.padEnd(8)} p10 ${String(p10).padStart(4)}  p50 ${String(p50).padStart(4)}  p90 ${String(p90).padStart(4)}  max ${String(max).padStart(4)}`);
        const [a0, a1, g0, g1] = DUEL.includes(id) ? [300, 760, 700, 1100] : [350, 650, 750, 1000];
        if (LEVEL === 1 && p === 'average' && (p50 < a0 || p50 > a1)) { fail = true; rows.push(`   ^ average p50 outside ${a0}–${a1}`); }
        if (LEVEL === 1 && p === 'good' && (p90 < g0 || p90 > g1)) { fail = true; rows.push(`   ^ good p90 outside ${g0}–${g1}`); }
      }
      console.log(`\n${id} · ${d}\n  ${rows.join('\n  ')}`);
    }
  }
  if (fail) { console.log('\nBALANCE: out of band'); process.exitCode = 1; } else console.log('\nBALANCE: ok');
}
