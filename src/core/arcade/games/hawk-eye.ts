// Hawk Eye: a flock appears; one bird is a different species. Tap it, fast. Every fourth round is a count round:
// tap every bird of the named kind. Grids grow from 3×3 to 5×5. Wrong taps cost time and your streak.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, hudOf, judge, lapses, pace, press, rawRun, say, tick, win, type Base, type GameDef } from '../sim';
import { between, makeRng } from '../rng';

export const LOOKALIKES: [string, string][] = [
  // same shape, different markings: checked side by side at game scale so the odd bird is always findable
  ['houspa', 'eutspa'], ['amerob', 'eurrob'], ['amecro', 'houcro'], ['blujay', 'eurjay'], ['bkcchi', 'gretit'], ['moudov', 'eardov'],
  ['amegfi', 'eurgol'], ['comgra', 'eursta'], ['eurbla', 'rewbla'], ['whbnut', 'tuftit'], ['mallar', 'spbduc'], ['houfin', 'eurgre'],
];
export const AREA = { x: 20, y: 60, w: 320, h: 380 };
export interface Round { n: number; cells: string[]; flip: boolean[]; targets: number[]; found: number[]; count: boolean; start: number; name: string; odd: string }
export interface HawkState extends Base { round: Round | null; rounds: number; clean: number; cleanRounds: number; gap: number; fast: number; limit: number }
export const cellPos = (n: number, i: number) => {
  const cw = AREA.w / n, ch = AREA.h / n;
  return { x: AREA.x + (i % n) * cw + cw / 2, y: AREA.y + Math.floor(i / n) * ch + ch / 2, s: Math.min(cw, ch) };
};

function create(setup: SimSetup): Sim<HawkState> {
  const r = makeRng(setup.seed);
  const b = base(setup, 60);
  const sp = pace(setup), w = win(setup);
  if (setup.affinity) b.tokens++;
  const st: HawkState = { ...b, round: null, rounds: 0, clean: 0, cleanRounds: 0, gap: 0.8, fast: 1.3 * w, limit: 6 / sp };
  function newRound() {
    const k = st.rounds;
    const n = k < 3 ? 3 : k < 7 ? 4 : 5;
    const [a, o] = LOOKALIKES[Math.floor(r() * LOOKALIKES.length)];
    const [decoy, odd] = r() < 0.5 ? [a, o] : [o, a];
    const count = k % 4 === 3;
    const total = n * n, targets: number[] = [];
    const want = count ? 2 + Math.floor(r() * 3) : 1;
    while (targets.length < want) { const i = Math.floor(r() * total); if (!targets.includes(i)) targets.push(i); }
    st.round = { n, cells: Array.from({ length: total }, (_, i) => (targets.includes(i) ? odd : decoy)), flip: Array.from({ length: total }, () => r() < 0.5), targets, found: [], count, start: st.t, name: odd, odd };
    st.clean = 0;
    if (count) say(st, `Count round! Tap every odd bird (${want}).`, 1.6);
  }
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    if (!st.round) { st.gap -= dt; if (st.gap <= 0 && st.t < st.seconds - 1.5) newRound(); return; }
    const rd = st.round;
    if (inp.justDown) {
      const x = inp.x * 360, y = inp.y * 480;
      if (x >= AREA.x && x <= AREA.x + AREA.w && y >= AREA.y && y <= AREA.y + AREA.h) {
        const i = Math.floor((y - AREA.y) / (AREA.h / rd.n)) * rd.n + Math.floor((x - AREA.x) / (AREA.w / rd.n));
        const c = cellPos(rd.n, i);
        if (rd.targets.includes(i) && !rd.found.includes(i)) {
          rd.found.push(i);
          const quick = st.t - rd.start <= st.fast * (rd.count ? 1.6 : 1) * (rd.n / 3);
          judge(st, quick ? 'perfect' : 'good', { perfect: 100, good: 60 }, c.x, c.y, quick ? 'SHARP EYE!' : 'FOUND IT');
          if (quick) st.clean++;
        } else if (!rd.found.includes(i)) { judge(st, 'miss', { perfect: 0, good: 0 }, c.x, c.y, 'NOT THAT ONE'); st.clean = -99; rd.start -= 0.5; }
      }
    }
    const over = rd.found.length === rd.targets.length;
    if (over || st.t - rd.start > st.limit) {
      if (!over) { const c = cellPos(rd.n, rd.targets.find((t) => !rd.found.includes(t))!); judge(st, 'miss', { perfect: 0, good: 0 }, c.x, c.y, 'IT FLEW OFF'); }
      else { const spd = Math.max(0, Math.round(80 - (st.t - rd.start) * 25)); st.raw += spd; if (st.clean === rd.targets.length) st.cleanRounds++; }
      st.rounds++; st.round = null; st.gap = 0.45;
    }
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: st.round ? (st.round.count ? `Tap all ${st.round.targets.length} odd birds (${st.round.found.length})` : 'Tap the odd bird') : `Round ${st.rounds + 1}` }),
    result: () => rawRun(st, st.cleanRounds >= 8 && st.misses === 0, [
      { label: 'Rounds', value: String(st.rounds) }, { label: 'Perfect rounds', value: String(st.cleanRounds) },
      { label: 'Sharp / found / wrong', value: `${st.perfects} / ${st.goods} / ${st.misses}` }, { label: 'Longest streak', value: String(st.maxCombo) },
    ]),
  };
}

export const def: GameDef<HawkState> = {
  create,
  factor: (s) => (s.difficulty === 'rookie' ? 0.65 : 0.73),
  bot: (p, r) => {
    const away = lapses(p, r); let at = -1, rid = -1, slip = false;
    return (st, dt) => {
      const rd = st.round;
      if (!rd || away(dt)) return NO_INPUT;
      if (rid !== rd.start) { rid = rd.start; at = rd.start + 0.35 + p.react * 2 + rd.n * rd.n * (0.02 + p.err * 0.25) * between(r, 0.6, 1.4); }
      if (st.t < at) return NO_INPUT;
      at = st.t + p.react + 0.3 + p.err * 2;
      slip = r() < p.err * 1.2;
      const left = rd.targets.filter((t) => !rd.found.includes(t));
      const i = slip ? (left[0] + 1) % (rd.n * rd.n) : left[0];
      const c = cellPos(rd.n, i);
      return press(c.x / 360, c.y / 480);
    };
  },
};
