// Pet care. Birds living in your Aviary slowly get hungry and eat from the feeder you keep filled.
// Birds resting in the Bird Box don't get hungry. Birds never die or leave: hungry birds are just weak.
import type { Sighting } from './model';

export const MAX_HP = 100;
export const MIN_HP = 10;
export const DRAIN_PER_HOUR = 1;     // without food: full → hungry (<45) in about 2 days, weak in under 4
export const EAT_BELOW = 97;         // v1.54: birds graze whenever they're a little below full…
export const SNACK = 3;              // …a few bites at a time (1 food point = 1 HP)…
export const SNACK_GAP_MS = 45 * 60_000; // …at most once every 45 minutes each (every 15 when hungry, below 60)
const STEP_MS = 15 * 60_000;         // time away is replayed in 15-minute steps
const MAX_CATCHUP_MS = 30 * 86400_000;
export const FEEDER_CAP = 200;       // feeder holds this many food points
export const AVIARY_MAX = 10; // v1.37: 10 at a time; with more birds, they take turns (see rotateAviary)
export const ROTATE_MS = 3 * 3600_000; // a swap every 3 hours

export type Food = 'seeds' | 'berries' | 'worms';
/** Bags you buy with Feather Coins and pour into the feeder. Bigger bags are better value. */
export const FOODS: Record<Food, { name: string; points: number; price: number; icon: string; desc: string }> = {
  seeds: { name: 'Seed Mix', points: 25, price: 10, icon: '🌾', desc: 'Small bag. Fills the feeder by 25' },
  berries: { name: 'Berry Mash', points: 60, price: 22, icon: '🫐', desc: 'Medium bag. Fills the feeder by 60' },
  worms: { name: 'Mealworm Tub', points: 120, price: 40, icon: '🪱', desc: 'Big tub. Fills the feeder by 120' },
};

export interface Pet { hp: number; at: string; resting?: boolean; fedAt?: string }

/**
 * What is inside the feeder, as layers poured one on top of another (bottom first).
 * Birds eat from the top, so the food you poured last is what they eat first and what you see go down.
 */
export interface FoodLayer { food: Food; pts: number }
export interface FeederState {
  level: number; layers?: FoodLayer[];
  at?: string;        // v1.54: when the birds last grazed (time since then is replayed)
  unseen?: { before: FoodLayer[]; meals: Record<string, number> }; // meals the Aviary hasn't shown yet
}
const sumPts = (ls: FoodLayer[]) => ls.reduce((n, l) => n + l.pts, 0);

/** Pour food on top; the same food as the top layer just makes that layer deeper. */
export function pourLayers(ls: FoodLayer[], food: Food, pts: number): FoodLayer[] {
  if (pts <= 0) return ls;
  const top = ls[ls.length - 1];
  return top && top.food === food ? [...ls.slice(0, -1), { food, pts: top.pts + pts }] : [...ls, { food, pts }];
}
/** Birds eat `pts` from the top down. */
export function eatLayers(ls: FoodLayer[], pts: number): FoodLayer[] {
  const out = ls.map((l) => ({ ...l }));
  let left = Math.max(0, pts);
  while (left > 0 && out.length) {
    const top = out[out.length - 1], bite = Math.min(top.pts, left);
    top.pts -= bite; left -= bite;
    if (top.pts <= 1e-9) out.pop();
  }
  return out;
}
/** The feeder's layers, always adding up to its level. Saves from before v1.33 had seed only. */
export function layersOf(f: FeederState): FoodLayer[] {
  const ls = (f.layers ?? []).filter((l) => l.pts > 0 && l.food in FOODS);
  const have = sumPts(ls);
  if (have > f.level) return eatLayers(ls, have - f.level);
  if (have < f.level) return [{ food: 'seeds', pts: f.level - have }, ...ls];
  return ls;
}

/** HP at a moment, before rounding. */
export function hpAt(s: Pick<Sighting, 'pet' | 'capturedAt'>, now = new Date()): number {
  const p = s.pet ?? { hp: 80, at: s.capturedAt };
  if (p.resting) return Math.max(MIN_HP, p.hp);
  const hours = Math.max(0, (now.getTime() - new Date(p.at).getTime()) / 3600e3);
  return Math.max(MIN_HP, p.hp - hours * DRAIN_PER_HOUR);
}
export function hpNow(s: Pick<Sighting, 'pet' | 'capturedAt'>, now = new Date()): number {
  return Math.round(hpAt(s, now));
}

export type Mood = 'thriving' | 'content' | 'hungry' | 'weak';
export function mood(hp: number): Mood {
  return hp >= 75 ? 'thriving' : hp >= 45 ? 'content' : hp > MIN_HP ? 'hungry' : 'weak';
}
export const MOOD_LINE: Record<Mood, string> = {
  thriving: 'Thriving', content: 'Content', hungry: 'Hungry — fill the feeder', weak: 'Weak — needs the feeder',
};

export interface Meal { id: string; ate: number }

/**
 * v1.54 grazing. Replays the time between `from` and `to`: every Aviary bird slowly gets hungry, and any bird a little
 * below full pecks a small snack (SNACK food points → SNACK HP) at most once every 45 minutes, hungriest first, while there
 * is food. So the feeder goes down about as fast as the birds get hungry, and once it's empty their HP slowly falls.
 */
export function graze(birds: Sighting[], level: number, from: Date, to: Date): { birds: Sighting[]; level: number; meals: Meal[] } {
  const end = to.getTime();
  let t = Math.max(from.getTime(), end - MAX_CATCHUP_MS);
  const live = birds.filter((b) => !b.pet?.resting).map((b) => ({
    b, hp: hpAt(b, new Date(t)), fed: b.pet?.fedAt ? Date.parse(b.pet.fedAt) : 0, ate: 0,
  }));
  while (t < end) {
    const dt = Math.min(STEP_MS, end - t); t += dt;
    for (const x of live) x.hp = Math.max(MIN_HP, x.hp - (dt / 3600e3) * DRAIN_PER_HOUR);
    for (const x of [...live].sort((p, q) => p.hp - q.hp)) {
      if (level <= 1e-9 || x.hp >= EAT_BELOW || t - x.fed < (x.hp < 60 ? STEP_MS : SNACK_GAP_MS)) continue;
      const bite = Math.min(SNACK, level, MAX_HP - x.hp);
      x.hp += bite; level -= bite; x.ate += bite; x.fed = t;
    }
  }
  const iso = to.toISOString();
  const out = new Map(live.map((x) => [x.b.id, { ...x.b, pet: { hp: Math.round(x.hp * 100) / 100, at: iso, ...(x.fed ? { fedAt: new Date(x.fed).toISOString() } : {}) } }]));
  const meals = live.filter((x) => x.ate > 1e-9).map((x) => ({ id: x.b.id, ate: Math.round(x.ate * 100) / 100 }));
  return { birds: birds.map((b) => out.get(b.id) ?? b), level: Math.max(0, Math.round(level * 100) / 100), meals };
}

export function rest(s: Sighting, now = new Date()): Sighting {
  return { ...s, pet: { hp: hpNow(s, now), at: now.toISOString(), resting: true } };
}
export function wake(s: Sighting, now = new Date()): Sighting {
  return { ...s, pet: { hp: hpNow(s, now), at: now.toISOString() } };
}
