// Drumline: three rings on a trunk. Notes slide down to the line; tap the lane as they arrive, hold the long ones
// for a Thunder Drum. Seeded patterns at a steady beat; windows tighten with difficulty and trainer level.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, errFor, hudOf, judge, lapses, pace, rawRun, tick, win, type Base, type GameDef } from '../sim';
import { makeRng } from '../rng';

export const HIT_Y = 400, LANES = [70, 180, 290];
export interface Note { id: number; t: number; lane: number; len: number; judged: 'perfect' | 'good' | 'miss' | null; holding: boolean; held: boolean }
export interface DrumState extends Base { notes: Note[]; travel: number; beat: number; perfectW: number; goodW: number; thunder: number; forgive: number; hits: number }

function create(setup: SimSetup): Sim<DrumState> {
  const r = makeRng(setup.seed);
  const b = base(setup, 75);
  const sp = pace(setup), d = dense(setup), w = win(setup);
  const beat = 60 / (92 * sp);
  const st: DrumState = { ...b, notes: [], travel: 1.7 / sp, beat, perfectW: 0.045 * w, goodW: 0.11 * w, thunder: 0, forgive: setup.affinity ? 1 : 0, hits: 0 };
  let id = 1;
  // patterns: four-beat bars, busier as the run goes on
  for (let t = 2, bar = 0; t < st.seconds - 1.5; t += beat * 4, bar++) {
    const busy = Math.min(0.85, 0.45 + bar * 0.02) * d;
    for (let k = 0; k < 4; k++) {
      const at = t + k * beat;
      if (r() < busy) {
        const lane = Math.floor(r() * 3), long = r() < 0.12 && k < 3;
        st.notes.push({ id: id++, t: at, lane, len: long ? beat * 2 : 0, judged: null, holding: false, held: false });
        if (long) { k += 1; continue; }
      }
      if (r() < busy * 0.35 && bar > 3) st.notes.push({ id: id++, t: at + beat / 2, lane: Math.floor(r() * 3), len: 0, judged: null, holding: false, held: false });
    }
  }
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt, st.t >= st.seconds && st.notes.every((n) => n.judged && !n.holding))) return;
    if (inp.justDown) {
      const lane = Math.max(0, Math.min(2, Math.floor(inp.x * 3)));
      let best: Note | null = null, be = Infinity;
      for (const n of st.notes) { if (n.judged || n.lane !== lane) continue; const e = Math.abs(st.t - n.t); if (e < be) { be = e; best = n; } }
      if (best && be <= st.goodW) {
        const j = judge(st, be <= st.perfectW ? 'perfect' : 'good', { perfect: 100, good: 50 }, LANES[lane], HIT_Y);
        best.judged = j; st.hits++;
        if (best.len) best.holding = true;
      } else if (best && be <= 0.3) { best.judged = judge(st, 'miss', { perfect: 0, good: 0 }, LANES[lane], HIT_Y, 'EARLY'); }
      else st.fx.push({ k: 'stray', x: LANES[lane], y: HIT_Y });
    }
    for (const n of st.notes) {
      if (n.holding) {
        if (!inp.down) { n.holding = false; st.fx.push({ k: 'tick', x: LANES[n.lane], y: HIT_Y }); }
        else if (st.t >= n.t + n.len) { n.holding = false; n.held = true; st.thunder++; st.raw += 60; st.fx.push({ k: 'big', x: LANES[n.lane], y: HIT_Y - 30, text: 'THUNDER DRUM' }); }
      }
      if (!n.judged && st.t - n.t > st.goodW) {
        if (st.forgive > 0) { st.forgive--; n.judged = 'good'; st.fx.push({ k: 'token', x: LANES[n.lane], y: HIT_Y, text: 'BARK SAVE' }); }
        else n.judged = judge(st, 'miss', { perfect: 0, good: 0 }, LANES[n.lane], HIT_Y);
      }
    }
  }
  return {
    state: st, update, done: () => st.done, hud: () => hudOf(st),
    result: () => {
      const total = st.notes.length;
      return rawRun(st, total > 0 && st.perfects / total >= 0.95 && st.misses === 0, [
        { label: 'Perfect / good / miss', value: `${st.perfects} / ${st.goods} / ${st.misses}` }, { label: 'Thunder Drums', value: String(st.thunder) },
        { label: 'Longest combo', value: String(st.maxCombo) }, { label: 'Notes', value: String(total) },
      ]);
    },
  };
}

export const def: GameDef<DrumState> = {
  create,
  bot: (p, r) => {
    const away = lapses(p, r); let holdLane = -1, holdUntil = 0;
    return (st, dt) => {
      const off = away(dt);
      if (holdLane >= 0 && st.t < holdUntil) return { ...NO_INPUT, down: true, x: (holdLane + 0.5) / 3, y: 0.8 };
      holdLane = -1;
      if (off) return NO_INPUT;
      for (const n of st.notes) {
        if (n.judged) continue;
        const when = n.t + errFor(n.id) * p.err * 1.6;
        if (st.t < when && st.t + dt >= when) {
          if (n.len) { holdLane = n.lane; holdUntil = n.t + n.len + 0.05; }
          return { ...NO_INPUT, down: true, justDown: true, tap: true, x: (n.lane + 0.5) / 3, y: 0.8, side: n.lane === 0 ? 'left' : 'right' };
        }
      }
      return NO_INPUT;
    };
  },
};
