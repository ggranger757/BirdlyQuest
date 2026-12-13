import { describe, expect, it } from 'vitest';
import { GAMES, GAME_BY_ID, UNLOCK } from '../src/core/arcade/games';
import { CUPS, rivalScore } from '../src/core/arcade/cups';
import { scoreRun, starsFor, tokensFor, windowBonus, nextMedal } from '../src/core/arcade/scoring';
import { makeRng, hashStr } from '../src/core/arcade/rng';
import { SCENES } from '../src/render/diorama';
import { speciesById } from '../src/data/provider';
import { createDash } from '../src/core/arcade/games/windward-dash';
import { createSkyring } from '../src/core/arcade/games/skyring';
import { laneIsClear, RACE_TABLE, raceTable } from '../src/core/arcade/engines/runner';
import { NO_INPUT, type Difficulty, type InputFrame, type RunResult, type SimSetup } from '../src/core/arcade/types';
import { featuredGame, recordArcadeRun, rivalOfDay, circuitTeam, arcadeOf, eventOpen, PLAYABLE } from '../src/app/arcade';
import { freshState, getState, setState } from '../src/app/store';
import { BADGES } from '../src/core/badges';
import { REGISTRY } from '../src/core/arcade/registry';

const setup = (d: Difficulty, seed = 7, extra: Partial<SimSetup> = {}): SimSetup => ({ difficulty: d, tuning: GAME_BY_ID['windward-dash'].tuning[d], seed, tokens: 0, affinity: false, assist: false, windowBonus: 0, ...extra });

describe('Flight Circuit registry', () => {
  it('has 24 games in six cups, with unique ids (v1.66)', () => {
    expect(GAMES).toHaveLength(24);
    expect(new Set(GAMES.map((g) => g.id)).size).toBe(24);
    expect(CUPS).toHaveLength(6);
  });
  it('has four games per cup, ordered 1..4', () => {
    for (const c of CUPS) expect(GAMES.filter((g) => g.cup === c.id).map((g) => g.order).sort()).toEqual([1, 2, 3, 4]);
  });
  it('references real scenes and has every piece of copy', () => {
    for (const g of GAMES) {
      expect(SCENES[g.scene]).toBeTruthy();
      for (const s of Object.values(g.scenes ?? {})) expect(SCENES[s!]).toBeTruthy();
      expect(g.howTo).toHaveLength(3);
      expect(g.fact.length).toBeGreaterThan(20);
      expect(g.rainbow.length).toBeGreaterThan(5);
      expect(g.tutorial.length).toBeGreaterThan(10);
    }
  });
  it('hosts and rivals fly real species', () => {
    for (const c of CUPS) {
      expect(speciesById(c.host.bird)).toBeTruthy();
      for (const r of c.rivals) expect(speciesById(r.bird)).toBeTruthy();
    }
  });
  it('every playable event has a sim and a bot', () => {
    expect(PLAYABLE.length).toBeGreaterThanOrEqual(2);
    for (const id of PLAYABLE) { expect(REGISTRY[id]).toBeTruthy(); expect(typeof REGISTRY[id]!.bot).toBe('function'); }
  });
});

describe('scoring', () => {
  it('normalizes to 0..1000 and applies the difficulty multiplier', () => {
    expect(scoreRun({ raw: 0, max: 1000, difficulty: 'pro' }).score).toBe(0);
    expect(scoreRun({ raw: 1000, max: 1000, difficulty: 'pro' }).score).toBe(1080);
    expect(scoreRun({ raw: 5000, max: 1000, difficulty: 'champion' }).score).toBe(1160);
  });
  it('awards stars at 300 / 550 / 800', () => {
    expect([299, 300, 549, 550, 799, 800].map(starsFor)).toEqual([0, 1, 1, 2, 2, 3]);
    expect(nextMedal(510)).toEqual({ gap: 40, name: 'silver' });
    expect(nextMedal(900)).toBeNull();
  });
  it('gives Second Winds from stat, level and Bond, capped at 3', () => {
    expect(tokensFor(40, 5, 0)).toBe(0);
    expect(tokensFor(60, 5, 0)).toBe(1);
    expect(tokensFor(80, 25, 0.2)).toBe(3);
    expect(tokensFor(99, 50, 0.3)).toBe(3);
    expect(tokensFor(99, 50, 0.3, true)).toBe(4); // assist adds one
    expect(windowBonus(50)).toBe(0); expect(windowBonus(99)).toBe(0.16);
  });
});

describe('determinism', () => {
  it('same seed, same numbers', () => {
    const a = makeRng(12345), b = makeRng(12345);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('same seed + same input = same race', () => {
    const run = () => {
      const s = createDash(setup('pro', 99));
      let i = 0;
      while (!s.done()) s.update(1 / 60, { ...NO_INPUT, down: (i++ >> 4) % 2 === 0 });
      return s.result();
    };
    expect(run()).toEqual(run());
  });
});

describe('Windward Dash course', () => {
  it('always leaves a safe lane', () => {
    for (const d of ['rookie', 'pro', 'champion'] as Difficulty[])
      for (let seed = 1; seed <= 25; seed++) expect(laneIsClear(createDash(setup(d, seed)).state, RACE_TABLE[d].gap)).toBe(true);
  });
  it('has no hazards in the first five seconds', () => {
    const s = createDash(setup('champion', 3)).state;
    expect(Math.min(...s.obstacles.map((o) => o.x))).toBeGreaterThanOrEqual(s.nominal * 5);
  });
  it('a bump costs time and points but never ends the race; a Second Wind absorbs it', () => {
    const plain = createDash(setup('pro', 5)), saved = createDash(setup('pro', 5, { tokens: 1 }));
    for (const s of [plain, saved]) { let n = 0; while (!s.done() && n++ < 60 * 120) s.update(1 / 60, NO_INPUT); }
    expect(plain.done()).toBe(true);
    expect(plain.result().place).toBeGreaterThan(0);
    expect(saved.state.saved + saved.state.bumps).toBeGreaterThan(0);
  });
});

const tap: InputFrame = { ...NO_INPUT, down: true, justDown: true, tap: true };
describe('Skyring', () => {
  it('a perfect bot scores above 1000 normalized and earns the rainbow', () => {
    const s = createSkyring({ ...setup('pro'), tuning: GAME_BY_ID.skyring.tuning.pro });
    while (!s.done()) {
      const g = s.state.gates.find((x) => !x.judged && s.state.t < x.arrive && s.state.t + 1 / 60 >= x.arrive);
      s.update(1 / 60, g ? { ...tap, side: g.orbit === 0 ? 'left' : 'right' } : NO_INPUT);
    }
    const r = s.result();
    expect(scoreRun({ raw: r.raw, max: r.max, difficulty: 'pro' }).normalized).toBe(1000);
    expect(r.misses).toBe(0);
    expect(r.rainbow).toBe(true);
  });
  it('spamming taps never beats timing (early taps are misses)', () => {
    const s = createSkyring({ ...setup('pro'), tuning: GAME_BY_ID.skyring.tuning.pro });
    let i = 0;
    while (!s.done()) s.update(1 / 60, i++ % 6 === 0 ? tap : NO_INPUT);
    expect(s.state.misses).toBeGreaterThan(s.state.perfects);
  });
  it('a Second Wind turns a miss into a good', () => {
    const s = createSkyring({ ...setup('pro'), tuning: GAME_BY_ID.skyring.tuning.pro, tokens: 2 });
    while (!s.done()) s.update(1 / 60, NO_INPUT);
    expect(s.state.goods).toBe(2);
    expect(s.state.tokens).toBe(0);
  });
});

describe('difficulty grows with trainer level', () => {
  it('Lv50 races are faster, tighter and have quicker rivals than Lv1', () => {
    const a = raceTable('pro', 1), b = raceTable('pro', 50);
    expect(b.gap).toBeLessThan(a.gap); expect(b.speed).toBeGreaterThan(a.speed); expect(b.moving).toBeGreaterThan(a.moving);
    expect(b.rivals[0]).toBeLessThan(a.rivals[0]);
    const lo = createDash(setup('pro', 4, { level: 1 })).state, hi = createDash(setup('pro', 4, { level: 50 })).state;
    expect(hi.nominal).toBeGreaterThan(lo.nominal);
    expect(laneIsClear(hi, hi.gap)).toBe(true); // still always a safe lane
  });
  it('Lv50 Skyring has faster birds and tighter windows', () => {
    const mk = (level: number) => createSkyring({ ...setup('pro', 4, { level }), tuning: GAME_BY_ID.skyring.tuning.pro }).state;
    const lo = mk(1), hi = mk(50);
    expect(hi.speedMul).toBeGreaterThan(lo.speedMul);
    expect(hi.perfectWin).toBeLessThan(lo.perfectWin);
    expect(hi.goodWin).toBeLessThan(lo.goodWin);
  });
});

describe('headless smoke', () => {
  it('every registered game completes with a finite, non-negative score', () => {
    for (const id of Object.keys(REGISTRY) as (keyof typeof REGISTRY)[]) for (const d of ['rookie', 'pro', 'champion'] as Difficulty[]) {
      const s = REGISTRY[id]!.make({ ...setup(d, 7), tuning: GAME_BY_ID[id].tuning[d] });
      let i = 0;
      while (!s.done() && i < 60 * 400) s.update(1 / 60, { ...NO_INPUT, down: (i >> 5) % 2 === 0, justDown: i % 37 === 0, tap: i % 37 === 0, x: ((i * 37) % 100) / 100, y: ((i * 53) % 100) / 100, boost: i % 300 === 0, swipe: i % 41 === 0 ? 'up' : null }), i++;
      const r = s.result(), sc = scoreRun({ raw: r.raw, max: r.max, difficulty: d });
      expect(s.done()).toBe(true);
      expect(Number.isFinite(sc.score)).toBe(true);
      expect(sc.score).toBeGreaterThanOrEqual(0);
      expect(sc.stars).toBeLessThanOrEqual(3);
    }
  });
});

describe('featured event and rivals', () => {
  it('the featured event is always one you can play', () => {
    for (let d = 1; d <= 20; d++) { const day = `2027-02-${String(d).padStart(2, '0')}`; expect(UNLOCK[featuredGame(day, 1)]).toBeLessThanOrEqual(1); expect(UNLOCK[rivalOfDay(day, 6).game]).toBeLessThanOrEqual(6); }
  });
  it('is stable within a day and changes across days', () => {
    expect(featuredGame('2026-12-01')).toBe(featuredGame('2026-12-01'));
    expect(featuredGame('2026-12-01')).not.toBe(featuredGame('2026-12-02'));
  });
  it('rival scores are deterministic, refresh every 5 levels, and stay beatable', () => {
    expect(rivalScore('gale', 'kofi', 7)).toBe(rivalScore('gale', 'kofi', 9));
    for (const c of CUPS) for (const r of c.rivals) for (let lv = 1; lv <= 50; lv++) {
      const s = rivalScore(c.id, r.id, lv); expect(s).toBeGreaterThanOrEqual(200); expect(s).toBeLessThanOrEqual(980);
    }
  });
});

describe('saves and rewards', () => {
  it('an old save without arcade reads as an empty Circuit', () => {
    const old = { ...freshState() } as any; delete old.arcade;
    const a = arcadeOf(old);
    expect(a.bests).toEqual({}); expect(a.runs).toBe(0);
    expect(freshState().arcade?.bests).toEqual({});
    for (const b of BADGES.filter((x) => x.category === 'Circuit')) expect(b.progress(old)).toBe(0);
  });

  // a day on which this event is neither featured nor the Rival of the Day, so only star rewards count
  function quietDay(id: RunResult['gameId']): Date {
    for (let d = 1; d < 60; d++) {
      const day = new Date(2027, 0, d, 12);
      const k = `2027-01-${String(d).padStart(2, '0')}`;
      if (featuredGame(k) !== id && rivalOfDay(k, 1).game !== id) return day;
    }
    throw new Error('no quiet day');
  }
  const run = (over: Partial<RunResult>): RunResult => ({
    gameId: 'skyring', birdId: 'loaner', difficulty: 'pro', score: 820, stars: 3, raw: 1, max: 1, perfects: 0, misses: 0, maxCombo: 0,
    rainbow: false, lines: [], durationMs: 1, seed: 1, assisted: false, at: new Date().toISOString(), ...over,
  });

  it('pays every star tier at once, once; repeats pay 5 up to 30 a day', () => {
    setState(() => freshState());
    const day = quietDay('skyring');
    const first = recordArcadeRun(run({}), day);
    expect(first.coins).toBe(95); expect(first.xp).toBe(120); expect(first.starsGained).toBe(3);
    const again = recordArcadeRun(run({ score: 900 }), day);
    expect(again.coins).toBe(5); expect(again.xp).toBe(0); expect(again.newBest).toBe(true);
    let total = 5;
    for (let i = 0; i < 8; i++) total += recordArcadeRun(run({ score: 500, stars: 1 }), day).coins;
    expect(total).toBe(30);
    expect(getState().arcade?.bests.skyring?.stars).toBe(3); // a bad run never removes a star
    expect(getState().arcade?.bests.skyring?.score).toBe(900);
    expect(getState().feathers).toBe(95 + 30);
  });

  it('the first gold of the day grows a real bird one level, three a day at most', () => {
    const s = freshState();
    setState(() => ({ ...s, sightings: [{ id: 'b1', speciesId: 'houspa', level: 7 } as any] }));
    const day = quietDay('skyring');
    expect(recordArcadeRun(run({ birdId: 'b1' }), day).birdLevel).toBe(8);
    expect(recordArcadeRun(run({ birdId: 'b1', score: 950 }), day).birdLevel).toBeNull(); // same event, same day
    expect(getState().sightings[0].level).toBe(8);
  });

  it('Scout the loaner is always on the team', () => {
    expect(circuitTeam(freshState()).some((b) => b.id === 'loaner')).toBe(true);
  });
  it('events unlock one by one as you level up', () => {
    expect(eventOpen('flycatcher', 1)).toBe(true);
    expect(eventOpen('beak-berry', 4)).toBe(false);
    expect(eventOpen('beak-berry', 5)).toBe(true);
    expect(eventOpen('berry-volley', 1)).toBe(false);
    expect(eventOpen('windward-dash', 1)).toBe(true);
    expect(eventOpen('skyring', 6)).toBe(false);
    expect(eventOpen('skyring', 7)).toBe(true);
    expect(eventOpen('kingfisher-dive', 12)).toBe(false);
    expect(eventOpen('kingfisher-dive', 13)).toBe(true);
    expect(eventOpen('champions-gauntlet', 44)).toBe(false);
    expect(eventOpen('champions-gauntlet', 45)).toBe(true);
    // the ladder covers the whole trainer range and each cup opens with its first event
    expect(Math.max(...Object.values(UNLOCK))).toBeGreaterThanOrEqual(40);
    for (const c of CUPS) expect(Math.min(...GAMES.filter((g) => g.cup === c.id).map((g) => UNLOCK[g.id]))).toBe(c.level);
    // a new trainer sees most of the Circuit locked
    expect(GAMES.filter((g) => eventOpen(g.id, 1)).length).toBe(2);
  });

  it('hash spreads ids', () => expect(hashStr('a')).not.toBe(hashStr('b')));
});
