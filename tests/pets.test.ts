import { describe, it, expect } from 'vitest';
import { hpNow, mood, MIN_HP, graze, rest, FOODS, pourLayers, eatLayers, layersOf, SNACK } from '../src/core/pets';
const at = '2026-05-01T08:00:00Z';
const bird = (id: string, hp: number): any => ({ id, capturedAt: at, pet: { hp, at } });
describe('pets and the feeder', () => {
  it('Aviary birds drain slowly and never below the floor', () => {
    expect(hpNow(bird('a', 80), new Date('2026-05-02T08:00:00Z'))).toBe(56); // 1 HP an hour
    expect(hpNow(bird('a', 80), new Date('2026-06-01T08:00:00Z'))).toBe(MIN_HP);
    expect(mood(MIN_HP)).toBe('weak');
  });
  it('resting birds in the Bird Box do not get hungry', () => {
    const r = rest(bird('a', 70), new Date(at));
    expect(hpNow(r, new Date('2026-07-01T08:00:00Z'))).toBe(70);
  });
  const H = (h: number) => new Date(Date.parse(at) + h * 3600e3);
  it('with food in the feeder, birds graze a little at a time and stay healthy, and the feeder goes down', () => {
    const r = graze([bird('a', 100), bird('b', 100)], 200, H(0), H(24));
    expect(hpNow(r.birds[0], H(24))).toBeGreaterThanOrEqual(94);
    expect(hpNow(r.birds[1], H(24))).toBeGreaterThanOrEqual(94);
    expect(r.level).toBeLessThan(200 - 40);              // about one food point per bird per hour
    expect(r.level).toBeGreaterThan(200 - 56);
    expect(r.meals.map((m) => m.id).sort()).toEqual(['a', 'b']);
  });
  it('each bite is small: a hungry bird refills slowly, not all at once', () => {
    const r = graze([bird('a', 40)], 200, H(0), H(1));   // hungry: a snack every 15 minutes
    expect(r.meals[0].ate).toBeLessThanOrEqual(4 * SNACK);
    expect(hpNow(r.birds[0], H(1))).toBeLessThan(55);
    const r2 = graze([bird('a', 40)], 200, H(0), H(8));   // but a few hours of food brings it back
    expect(hpNow(r2.birds[0], H(8))).toBeGreaterThanOrEqual(75); // back to thriving
  });
  it('when the food runs out, HP slowly goes down', () => {
    const r = graze([bird('a', 90)], 4, H(0), H(48));
    expect(r.level).toBe(0);
    expect(hpNow(r.birds[0], H(48))).toBeLessThan(50);
    expect(hpNow(r.birds[0], H(48))).toBeGreaterThan(MIN_HP);
  });
  it('the hungriest bird eats first when there is little food', () => {
    const r = graze([bird('a', 90), bird('b', 30)], 3, H(0), H(0.25));
    expect(r.meals).toEqual([{ id: 'b', ate: 3 }]);
  });
  it('resting birds are not fed and do not get hungry', () => {
    const r = graze([rest(bird('a', 50), new Date(at))], 100, H(0), H(10));
    expect(r.level).toBe(100); expect(hpNow(r.birds[0], H(10))).toBe(50);
  });
  it('replays at most 30 days', () => {
    const r = graze([bird('a', 100)], 200, H(0), H(24 * 400));
    expect(r.level).toBe(0); expect(hpNow(r.birds[0], H(24 * 400))).toBe(MIN_HP);
  });
  it('bigger bags are better value', () => {
    const per = (f: keyof typeof FOODS) => FOODS[f].points / FOODS[f].price;
    expect(per('worms')).toBeGreaterThan(per('seeds'));
  });
});

describe('feeder food layers (v1.33)', () => {
  it('pours on top, merges the same food, and birds eat from the top down', () => {
    let ls = pourLayers([], 'seeds', 25);
    ls = pourLayers(ls, 'berries', 60);
    ls = pourLayers(ls, 'berries', 20);
    expect(ls).toEqual([{ food: 'seeds', pts: 25 }, { food: 'berries', pts: 80 }]);
    const eaten = eatLayers(ls, 90);
    expect(eaten).toEqual([{ food: 'seeds', pts: 15 }]);
    expect(eatLayers(ls, 500)).toEqual([]);
  });
  it('old saves without layers are all seed, and layers always add up to the level', () => {
    expect(layersOf({ level: 60 })).toEqual([{ food: 'seeds', pts: 60 }]);
    expect(layersOf({ level: 50, layers: [{ food: 'worms', pts: 120 }] })).toEqual([{ food: 'worms', pts: 50 }]);
    expect(layersOf({ level: 100, layers: [{ food: 'worms', pts: 40 }] })).toEqual([{ food: 'seeds', pts: 60 }, { food: 'worms', pts: 40 }]);
  });
});
