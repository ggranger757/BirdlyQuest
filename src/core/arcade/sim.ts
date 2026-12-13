// Shared pieces for every Flight Circuit event: a base state, the judge (combo, Second Winds, juice), difficulty
// helpers (pace, windows and the trainer-level ramp), bots, and calibration against a flawless bot on the same seed.
import type { Difficulty, GFx, HudModel, InputFrame, RawRun, Sim, SimSetup } from './types';
import { NO_INPUT } from './types';
import { clamp, makeRng, type Rng } from './rng';
import { levelRamp } from './scoring';

export interface Base {
  t: number; seconds: number; fx: GFx[]; raw: number;
  perfects: number; goods: number; misses: number; combo: number; maxCombo: number; tokens: number; saved: number;
  line: string | null; lineT: number; ending: number; done: boolean;
}
export function base(setup: SimSetup, seconds: number): Base {
  return { t: 0, seconds: setup.seconds ?? seconds, fx: [], raw: 0, perfects: 0, goods: 0, misses: 0, combo: 0, maxCombo: 0, tokens: setup.tokens, saved: 0, line: null, lineT: 0, ending: 0, done: false };
}

export type Judge = 'perfect' | 'good' | 'miss';
export const comboMult = (combo: number) => Math.min(2, 1 + Math.floor(combo / 5) * 0.1);

/** Score one judgment. A Second Wind turns a miss into a good. Returns the judgment that stood. */
export function judge(b: Base, j: Judge, pts: { perfect: number; good: number }, x: number, y: number, label?: string, useToken = true): Judge {
  if (j === 'miss' && useToken && b.tokens > 0) { b.tokens--; b.saved++; j = 'good'; b.fx.push({ k: 'token', x, y, text: 'SECOND WIND' }); }
  if (j === 'miss') { b.misses++; b.combo = 0; b.fx.push({ k: 'miss', x, y, text: label ?? 'MISS' }); return j; }
  b.combo++; b.maxCombo = Math.max(b.maxCombo, b.combo);
  b.raw += (j === 'perfect' ? pts.perfect : pts.good) * comboMult(b.combo);
  if (j === 'perfect') b.perfects++; else b.goods++;
  b.fx.push({ k: j, x, y, combo: b.combo, text: label ?? (j === 'perfect' ? 'PERFECT' : 'GOOD') });
  return j;
}
export const say = (b: Base, line: string, secs = 2) => { b.line = line; b.lineT = secs; };
/** Clock, line timer and the end: call first in every update. Returns false once the run is over. */
export function tick(b: Base, dt: number, finished = b.t >= b.seconds): boolean {
  if (b.done) return false;
  b.lineT = Math.max(0, b.lineT - dt); if (b.lineT <= 0) b.line = null;
  if (finished) { b.ending += dt; if (b.ending >= 1) b.done = true; return false; }
  b.t += dt;
  return true;
}
export const hudOf = (b: Base, extra: Partial<HudModel> = {}): HudModel => ({ score: b.raw, progress: clamp(b.t / b.seconds, 0, 1), combo: b.combo, tokens: b.tokens, line: b.line ?? undefined,
  timeLeft: b.seconds < 900 ? Math.max(0, b.seconds - b.t) : undefined, ...extra });
export function rawRun(b: Base, rainbow: boolean, lines: RawRun['lines'], extra: Partial<RawRun> = {}): RawRun {
  return { raw: Math.round(b.raw), max: Math.max(1, Math.round(b.raw)), perfects: b.perfects, misses: b.misses, maxCombo: b.maxCombo, rainbow: rainbow && b.saved === 0, lines, ...extra };
}

// ─── difficulty ───
const PACE: Record<Difficulty, number> = { rookie: 0.85, pro: 1, champion: 1.15 };
/** game speed: difficulty × up to +20% by Lv50 */
export const pace = (s: SimSetup) => PACE[s.difficulty] * (1 + 0.2 * levelRamp(s.level));
/** timing-window multiplier: difficulty (1.35 / 1 / 0.8) × up to −22% by Lv50 × assist 1.4 × the bird's stat bonus */
export const win = (s: SimSetup, statBonus = true) => s.tuning.window * (1 - 0.22 * levelRamp(s.level)) * (s.assist ? 1.4 : 1) * (statBonus ? 1 + s.windowBonus : 1);
/** density: difficulty × up to +30% by Lv50 */
export const dense = (s: SimSetup) => s.tuning.density * (1 + 0.3 * levelRamp(s.level));
export const diffIndex = (s: SimSetup) => (s.difficulty === 'rookie' ? 0 : s.difficulty === 'pro' ? 1 : 2);

// ─── bots (calibration and the ceiling replay) ───
export interface Profile { err: number; lapse: number; react: number }
export const PERFECT: Profile = { err: 0, lapse: 0, react: 0.05 };
export type Bot<S> = (st: S, dt: number) => InputFrame;
export type BotFactory<S> = (p: Profile, r: Rng) => Bot<S>;
export interface GameDef<S = any> { create: (s: SimSetup) => Sim<S>; bot: BotFactory<S>; factor?: number | ((s: SimSetup) => number); fixedMax?: number | ((s: SimSetup) => number) }

/** A lapse model: once in a while the bot looks away for half a second. */
export function lapses(p: Profile, r: Rng) {
  let off = 0;
  return (dt: number) => { if (off > 0) { off -= dt; return true; } if (r() < p.lapse * dt) off = 0.5; return false; };
}
/** Fixed per-target error in [-1, 1], roughly bell-shaped. */
export const errFor = (id: number, salt = 0) => (makeRng(id * 7919 + salt)() + makeRng(id * 31 + 5 + salt)() - 1);
export const press = (x: number, y: number, extra: Partial<InputFrame> = {}): InputFrame => ({ ...NO_INPUT, down: true, justDown: true, tap: true, x, y, side: x < 0.5 ? 'left' : 'right', ...extra });
export const holdAt = (x: number, y: number, justDown = false): InputFrame => ({ ...NO_INPUT, down: true, justDown, x, y, side: x < 0.5 ? 'left' : 'right' });

/** Build the sim and its ceiling: the raw score a flawless bot gets on this same seed, × factor. */
export function calibrated<S>(def: GameDef<S>, setup: SimSetup): Sim<S> {
  const sim = def.create(setup);
  if (def.fixedMax) return withCeiling(sim, typeof def.fixedMax === 'function' ? def.fixedMax(setup) : def.fixedMax); // head-to-head events: one flawless replay says little
  const ref = def.create({ ...setup, tokens: 0, assist: false, windowBonus: 0, affinity: false });
  const bot = def.bot(PERFECT, makeRng(setup.seed ^ 0x9e3779b9));
  const dt = 1 / 60;
  let n = 0;
  while (!ref.done() && n++ < 60 * 400) ref.update(dt, bot(ref.state, dt));
  // Rookie courses are easier, so their ceiling sits a little higher; Champion's a little lower (it already pays ×1.16)
  const f = (typeof def.factor === 'function' ? def.factor(setup) : def.factor ?? 0.95) * { rookie: 1.08, pro: 1, champion: 0.95 }[setup.difficulty];
  return withCeiling(sim, Math.max(1, ref.result().raw * f));
}
function withCeiling<S>(sim: Sim<S>, ceiling: number): Sim<S> {
  return {
    state: sim.state,
    update: (d, i) => sim.update(d, i),
    done: () => sim.done(),
    hud: () => { const h = sim.hud(); return { ...h, score: Math.round((1000 * h.score) / ceiling) }; },
    result: () => ({ ...sim.result(), max: Math.round(ceiling) }),
  };
}

export { clamp };
