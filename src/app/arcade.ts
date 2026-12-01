// Flight Circuit store actions: record a run, pay stars once, cap repeat play, grow birds, award cups.
// Every run is saved in one setState. Nothing here runs per frame.
import type { ArcadeState, GameState } from '../core/model';
import type { ArcadeBird, CupId, GameId, RunResult, StatKind } from '../core/arcade/types';
import { CUPS, CUP_BY_ID, cupUnlocked, rivalScore } from '../core/arcade/cups';
import { GAMES, GAME_BY_ID, gamesIn } from '../core/arcade/games';
import { BIRD_LEVELS_PER_DAY, RAINBOW, REPEAT, STAR_COINS, STAR_XP, tokensFor } from '../core/arcade/scoring';
import { hashStr } from '../core/arcade/rng';
import { bondFor, contestStat } from '../core/trials';
import { dayKey, trainerLevel } from '../core/xp';
import { speciesById } from '../data/provider';
import { awardBadges, getState, logEvent, setState } from './store';
import { teamOf } from './team';

export interface ArcadeReward {
  coins: number; xp: number; newBest: boolean; prevBest: number; starsGained: number; medal: 0 | 1 | 2 | 3; rainbow: boolean; rainbowNew: boolean;
  birdLevel: number | null; cupTrophy: CupId | null; cupCrown: CupId | null; champion: boolean;
  featured: boolean; rivalBonus: string | null; repeat: number;
}

export const emptyArcade = (): ArcadeState => ({ bests: {}, cups: {}, runs: 0, seen: [], played: [], assists: false });
export const arcadeOf = (s: GameState): ArcadeState => ({ ...emptyArcade(), ...(s.arcade ?? {}) });

/** Events that can be played today (the rest are announced on the hub). */
export const PLAYABLE = GAMES.filter((m) => m.playable).map((m) => m.id);

/** One featured event a day, stepping through the playable events in a fixed shuffled order. */
export function featuredGame(day: string = dayKey(new Date())): GameId {
  const [y, m, d] = day.split('-').map(Number);
  const n = Math.floor(Date.UTC(y, m - 1, d) / 864e5);
  const order = [...PLAYABLE].sort((a, b) => hashStr(a) - hashStr(b));
  return order[((n % order.length) + order.length) % order.length];
}

/** Rival of the Day: one rival, one event, one score to beat for a small bonus. */
export function rivalOfDay(day: string, level: number): { cup: CupId; rival: (typeof CUPS)[number]['rivals'][number]; game: GameId; score: number } {
  const h = hashStr(`rival|${day}`);
  const game = PLAYABLE[h % PLAYABLE.length];
  const cup = GAME_BY_ID[game].cup;
  const rival = CUP_BY_ID[cup].rivals[(h >>> 8) % 3];
  return { cup, rival, game, score: rivalScore(cup, rival.id, level, game) };
}

/** Cup level gates apply to events once a whole cup has shipped. Until then the playable flagships are open to
 *  everyone, so a new trainer can try the Circuit on day one (see DECISIONS.md, v1.56). */
export function eventOpen(id: GameId, level: number): boolean {
  const m = GAME_BY_ID[id];
  if (!m.playable) return false;
  const whole = gamesIn(m.cup).every((g) => g.playable);
  return whole ? cupUnlocked(m.cup, level) : true;
}

export function arcadeTotals(s: GameState = getState()) {
  const a = arcadeOf(s);
  const bests = Object.values(a.bests);
  return {
    stars: bests.reduce((n, b) => n + (b?.stars ?? 0), 0),
    rainbow: bests.filter((b) => b?.rainbow).length,
    trophies: Object.values(a.cups).filter((c) => c?.trophy).length,
    crowns: Object.values(a.cups).filter((c) => c?.crown).length,
  };
}
export const cupStars = (s: GameState, cup: CupId) => gamesIn(cup).reduce((n, m) => n + (s.arcade?.bests[m.id]?.stars ?? 0), 0);

// ─── the roster ───
export const LOANER_ID = 'loaner';
const STATS: StatKind[] = ['song', 'display', 'sky', 'forage'];

/** Your Circuit roster: your best bird of each species (plus partner), and Scout the loaner sparrow, always. */
export function circuitTeam(s: GameState): ArcadeBird[] {
  const bond = bondFor(trainerLevel(s.xp).level);
  const team: ArcadeBird[] = teamOf(s.sightings, s.partner).map((c) => {
    const sighting = s.sightings.find((x) => x.id === c.sightingId);
    return {
      id: c.sightingId ?? c.sp.id, speciesId: c.sp.id, name: sighting?.nickname || c.sp.common, level: c.level, quality: c.quality,
      parts: c.parts, family: c.sp.family, bond, stats: Object.fromEntries(STATS.map((k) => [k, contestStat(c.sp, k)])) as Record<StatKind, number>,
    };
  });
  const sp = speciesById('houspa')!;
  team.push({ id: LOANER_ID, speciesId: 'houspa', name: 'Scout (loaner)', level: 5, quality: 40, family: sp.family, bond,
    stats: { song: 50, display: 50, sky: 50, forage: 50 } });
  return team;
}

export const birdTokens = (b: ArcadeBird, stat: StatKind, assist: boolean) => tokensFor(b.stats[stat], b.level, b.bond, assist);
export const hasAffinity = (b: ArcadeBird, id: GameId) => GAME_BY_ID[id].affinity.families.includes(b.family);

// ─── settings / tutorial ───
const patch = (f: (a: ArcadeState) => Partial<ArcadeState>) => setState((s) => { const a = arcadeOf(s); return { ...s, arcade: { ...a, ...f(a) } }; });
export const setArcadeAssist = (on: boolean) => patch(() => ({ assists: on }));
export const markArcadeSeen = (id: GameId) => patch((a) => ({ seen: a.seen.includes(id) ? a.seen : [...a.seen, id] }));
export const markArcadeWelcomed = () => patch(() => ({ welcomed: true }));

// ─── recording a run ───
export function recordArcadeRun(r: RunResult, now = new Date()): ArcadeReward {
  const s = getState();
  const a0 = arcadeOf(s);
  const today = dayKey(now);
  const a: ArcadeState = a0.day === today ? a0 : { ...a0, day: today, repeatCoins: {}, levelled: [], birdLevels: 0 };
  const prev = a.bests[r.gameId];
  const prevStars = prev?.stars ?? 0;
  const level = trainerLevel(s.xp).level;
  let coins = 0, xp = 0, starCoins = 0;
  for (let t = prevStars + 1; t <= r.stars; t++) { starCoins += STAR_COINS[t]; xp += STAR_XP[t]; }
  const rainbowNew = r.rainbow && r.score >= RAINBOW.minScore && !prev?.rainbow;
  if (rainbowNew) { starCoins += RAINBOW.coins; xp += RAINBOW.xp; }
  // the featured event pays double star coins once a day
  const isFeatured = r.gameId === featuredGame(today);
  const featured = isFeatured && starCoins > 0 && a.featuredBonus !== today;
  coins += featured ? starCoins * 2 : starCoins;
  // a run that earns nothing new still pays a little, up to 30 a day per event
  let repeat = 0;
  if (starCoins === 0) {
    const used = a.repeatCoins?.[r.gameId] ?? 0;
    repeat = Math.max(0, Math.min(REPEAT.coins, REPEAT.capPerEventPerDay - used));
    coins += repeat;
  }
  // Rival of the Day
  const rod = rivalOfDay(today, level);
  const rivalBonus = rod.game === r.gameId && r.score > rod.score && a.rivalClaimed !== today ? rod.rival.name : null;
  if (rivalBonus) coins += 15;
  // the first gold (or rainbow) on an event each day grows the bird a level, three a day at most
  const sighting = s.sightings.find((x) => x.id === r.birdId);
  const growBird = (r.stars === 3 || rainbowNew) && !!sighting && (sighting.level ?? 5) < 50
    && !(a.levelled ?? []).includes(r.gameId) && (a.birdLevels ?? 0) < BIRD_LEVELS_PER_DAY;
  const birdLevel = growBird ? (sighting!.level ?? 5) + 1 : null;
  // best
  const newBest = !prev || r.score > prev.score;
  const best = newBest
    ? { score: r.score, stars: Math.max(prevStars, r.stars) as 0 | 1 | 2 | 3, rainbow: !!prev?.rainbow || rainbowNew, at: r.at, birdId: r.birdId,
        speciesId: sighting?.speciesId ?? (r.birdId === LOANER_ID ? 'houspa' : undefined), difficulty: r.difficulty, ghost: r.ghost, assisted: r.assisted }
    : { ...prev!, stars: Math.max(prevStars, r.stars) as 0 | 1 | 2 | 3, rainbow: prev!.rainbow || rainbowNew };
  const bests = { ...a.bests, [r.gameId]: best };
  // cups
  const cup = GAME_BY_ID[r.gameId].cup;
  const stars = gamesIn(cup).reduce((n, m) => n + (bests[m.id]?.stars ?? 0), 0);
  const oldCup = a.cups[cup] ?? { trophy: false, crown: false };
  const cupTrophy = !oldCup.trophy && stars >= 8 ? cup : null;
  const cupCrown = !oldCup.crown && stars >= 12 ? cup : null;
  if (cupTrophy) { coins += 100; xp += 150; }
  if (cupCrown) { coins += 200; xp += 300; }
  const cups = { ...a.cups, [cup]: { trophy: oldCup.trophy || !!cupTrophy, crown: oldCup.crown || !!cupCrown, at: cupTrophy || cupCrown ? r.at : oldCup.at } };
  const champion = !a.champion && CUPS.every((c) => cups[c.id]?.crown);
  if (champion) { coins += 300; xp += 500; }

  setState((st) => ({
    ...st,
    feathers: st.feathers + coins, xp: st.xp + xp,
    sightings: growBird ? st.sightings.map((x) => (x.id === r.birdId ? { ...x, level: birdLevel! } : x)) : st.sightings,
    arcade: {
      ...a, bests, cups, runs: a.runs + 1, champion: a.champion || champion,
      played: a.played.includes(r.gameId) ? a.played : [...a.played, r.gameId],
      repeatCoins: { ...(a.repeatCoins ?? {}), [r.gameId]: (a.repeatCoins?.[r.gameId] ?? 0) + repeat },
      levelled: growBird ? [...(a.levelled ?? []), r.gameId] : a.levelled,
      birdLevels: (a.birdLevels ?? 0) + (growBird ? 1 : 0),
      featuredDays: isFeatured && !(a.featuredDays ?? []).includes(today) ? [...(a.featuredDays ?? []), today] : a.featuredDays,
      featuredBonus: featured ? today : a.featuredBonus,
      rivalClaimed: rivalBonus ? today : a.rivalClaimed,
    },
  }));
  logEvent('arcade_run', { game: r.gameId, score: r.score, stars: r.stars, difficulty: r.difficulty, bird: r.birdId, seed: r.seed });
  setTimeout(() => { try { awardBadges(); } catch { /* ignore */ } }, 0);
  return {
    coins, xp, newBest, prevBest: prev?.score ?? 0, starsGained: Math.max(0, r.stars - prevStars), medal: r.stars, rainbow: r.rainbow, rainbowNew,
    birdLevel, cupTrophy, cupCrown, champion, featured, rivalBonus, repeat,
  };
}
