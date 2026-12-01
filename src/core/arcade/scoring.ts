// Scoring, medals and Second Wind tokens. Birds change forgiveness, never the score ceiling.
import type { Difficulty, StatKind } from './types';
import { clamp } from './rng';

/** How far up the level ramp a trainer is: 0 at Lv1, 1 at Lv50. Every event gets harder along it. */
export const levelRamp = (level = 1) => clamp((level - 1) / 49, 0, 1);

// v1.57: everyone plays the normal ('pro') course; the old Rookie/Champion rows remain for old saves and tests
export const DIFF_MULT: Record<Difficulty, number> = { rookie: 1.0, pro: 1.08, champion: 1.16 };
export const MEDALS = { bronze: 300, silver: 550, gold: 800 } as const;
export const STAR_COINS = [0, 15, 30, 50] as const;
export const STAR_XP = [0, 20, 40, 60] as const;
export const RAINBOW = { coins: 25, xp: 30, minScore: 700 } as const;
export const REPEAT = { coins: 5, capPerEventPerDay: 30 } as const;
export const BIRD_LEVELS_PER_DAY = 3;

/** Higher course levels are harder, so they pay a little more: up to ×1.10 at Lv50. */
export const levelBonus = (level = 1) => 1 + 0.1 * levelRamp(level);
export function scoreRun({ raw, max, difficulty, level = 1 }: { raw: number; max: number; difficulty: Difficulty; level?: number }) {
  const normalized = max > 0 ? clamp(Math.round((1000 * raw) / max), 0, 1000) : 0;
  const score = clamp(Math.round(normalized * DIFF_MULT[difficulty] * levelBonus(level)), 0, 1200);
  return { normalized, score, stars: starsFor(score) };
}

export function starsFor(score: number): 0 | 1 | 2 | 3 {
  return score >= MEDALS.gold ? 3 : score >= MEDALS.silver ? 2 : score >= MEDALS.bronze ? 1 : 0;
}

export const MEDAL_NAME = ['No medal', 'Bronze', 'Silver', 'Gold'] as const;

/** "62 points to silver", or null once gold is reached. */
export function nextMedal(score: number): { gap: number; name: string } | null {
  if (score < MEDALS.bronze) return { gap: MEDALS.bronze - score, name: 'bronze' };
  if (score < MEDALS.silver) return { gap: MEDALS.silver - score, name: 'silver' };
  if (score < MEDALS.gold) return { gap: MEDALS.gold - score, name: 'gold' };
  return null;
}

/** Second Wind: each one cancels a miss or a bump. 0–3, from the event's stat, the bird's level and your Bond. */
export function tokensFor(stat: number, level: number, bond: number, assist = false): number {
  const t = (stat >= 75 ? 2 : stat >= 50 ? 1 : 0) + (level >= 20 ? 1 : 0) + (bond >= 0.15 ? 1 : 0);
  return clamp(t, 0, 3) + (assist ? 1 : 0);
}

/** Extra timing window from a strong stat: +8% per 20 points above 50, at most +20%. */
export function windowBonus(stat: number): number {
  return clamp(Math.floor(Math.max(0, stat - 50) / 20) * 0.08, 0, 0.2);
}

export const STAT_LABEL: Record<StatKind, string> = { song: 'Song', display: 'Display', sky: 'Sky', forage: 'Forage' };

