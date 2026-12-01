// Relay engine (Aviary Relay, Champion's Gauntlet): runs other events back to back as legs. Each leg is scored on its
// own 0–1000 scale; the relay averages them. Aviary Relay puts a timed baton handoff between legs; the Gauntlet shares
// one pool of Resilience (Second Winds) across its stages and ends with a Sky Joust.
import type { GFx, GameId, HudModel, InputFrame, RawRun, Sim, SimSetup } from '../types';
import { NO_INPUT } from '../types';
import { clamp, makeRng, type Rng } from '../rng';
import { press, type BotFactory, type Profile } from '../sim';
import { GAME_BY_ID } from '../games';

export interface Leg { id: GameId; seconds: number }
type Lookup = () => Partial<Record<GameId, { make: (s: SimSetup) => Sim<any>; bot: BotFactory<any> }>>;
export interface RelayState {
  t: number; legs: Leg[]; i: number; phase: 'leg' | 'handoff' | 'interlude' | 'over'; phaseT: number; sim: Sim<any> | null;
  scores: number[]; handoffs: ('perfect' | 'good' | 'miss')[]; fx: GFx[]; tokens: number; usedTokens: number;
  gauntlet: boolean; duelWon: boolean | null; ending: number; done: boolean; tapped: boolean;
}
export const HANDOFF = 1.3, ZONE = { center: 0.62, perfect: 0.06, good: 0.15 };

export function createRelay(setup: SimSetup, legs: Leg[], gauntlet: boolean, lookup: Lookup): Sim<RelayState> {
  const st: RelayState = { t: 0, legs, i: 0, phase: 'leg', phaseT: 0, sim: null, scores: [], handoffs: [], fx: [], tokens: setup.tokens + (gauntlet ? 1 : 0), usedTokens: 0,
    gauntlet, duelWon: null, ending: 0, done: false, tapped: false };
  const start = (i: number) => {
    const leg = legs[i], meta = GAME_BY_ID[leg.id];
    st.sim = lookup()[leg.id]!.make({ ...setup, tuning: meta.tuning[setup.difficulty], seconds: leg.seconds, seed: (setup.seed + i * 7919) >>> 0, tokens: gauntlet ? st.tokens : setup.tokens });
    st.phase = 'leg'; st.phaseT = 0;
  };
  start(0);
  function finishLeg() {
    const sim = st.sim!, res = sim.result();
    st.scores.push(clamp(Math.round((1000 * res.raw) / Math.max(1, res.max)), 0, 1000));
    if (gauntlet) { const left = (sim.state as { tokens?: number }).tokens ?? st.tokens; st.usedTokens += Math.max(0, st.tokens - left); st.tokens = left; }
    if (legs[st.i].id === 'sky-joust') { const j = sim.state as { wins: number; losses: number }; st.duelWon = j.wins > j.losses; if (j.wins === 2 && j.losses === 0) st.fx.push({ k: 'moment', x: 180, y: 200, text: 'A CLEAN SWEEP' }); }
    st.fx.push({ k: 'big', x: 180, y: 180, text: `${gauntlet ? 'STAGE' : 'LEG'} ${st.i + 1}: ${st.scores[st.i]}` });
    if (st.i === legs.length - 1) { st.phase = 'over'; st.sim = null; return; }
    st.phase = gauntlet ? 'interlude' : 'handoff'; st.phaseT = 0; st.tapped = false;
  }
  function update(dt: number, inp: InputFrame) {
    if (st.done) return;
    st.t += dt;
    if (st.phase === 'over') { st.ending += dt; if (st.ending >= 1.2) st.done = true; return; }
    if (st.phase === 'leg') { st.sim!.update(dt, inp); if (st.sim!.done()) finishLeg(); return; }
    st.phaseT += dt;
    if (st.phase === 'interlude') { if (st.phaseT >= 1.8) { st.i++; start(st.i); } return; }
    // handoff: tap as the marker crosses the perch
    const m = st.phaseT / HANDOFF;
    if (!st.tapped && inp.justDown) {
      st.tapped = true;
      const e = Math.abs(m - ZONE.center);
      const j = e <= ZONE.perfect ? 'perfect' : e <= ZONE.good ? 'good' : 'miss';
      st.handoffs.push(j);
      st.fx.push({ k: j, x: 180, y: 300, text: j === 'perfect' ? 'PERFECT HANDOFF' : j === 'good' ? 'HANDOFF' : 'FUMBLED' });
    }
    if (!st.tapped && m > 1) { st.tapped = true; st.handoffs.push('miss'); st.fx.push({ k: 'miss', x: 180, y: 300, text: 'DROPPED THE BATON' }); }
    if (st.tapped && st.phaseT > HANDOFF * 0.75 + 0.45) { st.i++; start(st.i); }
  }
  const handPts = () => st.handoffs.reduce((n, h) => n + (h === 'perfect' ? 60 : h === 'good' ? 30 : 0), 0);
  const total = () => st.scores.reduce((a, b) => a + b, 0) / legs.length + handPts() + (gauntlet && st.duelWon ? 150 : 0);
  return {
    state: st, update, done: () => st.done,
    hud: (): HudModel => {
      const inner = st.phase === 'leg' && st.sim ? st.sim.hud() : null;
      const partial = inner ? clamp(inner.score, 0, 1000) * (inner.progress ?? 0) : 0;
      const label = `${gauntlet ? 'Stage' : 'Leg'} ${Math.min(legs.length, st.i + 1)}/${legs.length} · ${GAME_BY_ID[legs[Math.min(legs.length - 1, st.i)].id].name}`;
      return {
        ...(inner ?? { combo: 0 }), score: Math.round((st.scores.reduce((a, b) => a + b, 0) + partial) / legs.length + handPts()),
        progress: clamp((st.i + (inner?.progress ?? (st.phase === 'over' ? 1 : 0))) / legs.length, 0, 1),
        tokens: gauntlet ? (inner?.tokens ?? st.tokens) : inner?.tokens ?? 0,
        objective: st.phase === 'handoff' ? 'Tap as the baton reaches the perch!' : st.phase === 'interlude' ? `Next: ${GAME_BY_ID[legs[st.i + 1].id].name}` : label,
      };
    },
    result: (): RawRun => {
      const clean = st.handoffs.every((h) => h === 'perfect');
      return {
        raw: Math.round(total()), max: gauntlet ? (setup.difficulty === 'rookie' ? 1180 : 1100) : 1350, // short legs are easier than full events, so the relay's ceiling sits higher perfects: st.handoffs.filter((h) => h === 'perfect').length, misses: st.handoffs.filter((h) => h === 'miss').length, maxCombo: 0,
        rainbow: gauntlet ? st.usedTokens === 0 && st.duelWon === true && st.scores[st.scores.length - 1] >= 900 : st.scores.length === legs.length && st.scores.every((x) => x >= 700) && clean,
        place: gauntlet ? (st.duelWon ? 1 : 2) : undefined,
        lines: [
          ...legs.map((l, i) => ({ label: `${gauntlet ? 'Stage' : 'Leg'} ${i + 1} · ${GAME_BY_ID[l.id].name}`, value: st.scores[i] != null ? String(st.scores[i]) : '–' })),
          ...(gauntlet ? [{ label: 'Resilience used', value: String(st.usedTokens) }, { label: 'Final duel', value: st.duelWon ? 'Won' : 'Lost' }] : [{ label: 'Handoffs', value: st.handoffs.map((h) => (h === 'perfect' ? '★' : h === 'good' ? '○' : '×')).join(' ') || '–' }]),
        ],
      };
    },
  };
}

export const relayBot = (lookup: Lookup): BotFactory<RelayState> => (p: Profile, r: Rng) => {
  let legBot: ((s: any, dt: number) => InputFrame) | null = null, leg = -1, plan = -1;
  return (st, dt) => {
    if (st.phase === 'leg' && st.sim) {
      if (leg !== st.i) { leg = st.i; legBot = lookup()[st.legs[st.i].id]!.bot(p, makeRng(r() * 1e9)); }
      return legBot!(st.sim.state, dt);
    }
    if (st.phase === 'handoff' && !st.tapped) {
      if (plan < 0) plan = HANDOFF * ZONE.center + (r() * 2 - 1) * p.err * 1.6 + p.react * 0.2;
      if (st.phaseT < plan && st.phaseT + dt >= plan) { plan = -1; return press(0.5, 0.7); }
    }
    return NO_INPUT;
  };
};
