// Plumage Pairs: a cabinet of feathers, two of each. Flip two at a time to match them. Each board hides near-twins:
// two pairs that differ by one stripe or a tip. Match both correctly to spot the mimic.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, hudOf, judge, lapses, pace, press, rawRun, tick, win, type Base, type GameDef } from '../sim';
import { makeRng, type Rng } from '../rng';

export interface Plume { base: number; stripes: number; tip: number; spot: boolean }
export interface Card { plume: Plume; key: string; open: boolean; done: boolean; mimic: boolean }
export interface PairsState extends Base {
  cards: Card[]; cols: number; rows: number; first: number | null; second: number | null; shut: number; board: number; peek: number;
  mimics: number; boards: number; clearT: number;
}
export const GRID = { x: 30, y: 70, w: 300, h: 370 };
const keyOf = (p: Plume) => `${p.base}${p.stripes}${p.tip}${p.spot ? 1 : 0}`;
export const cellAt = (st: PairsState, i: number) => {
  const cw = GRID.w / st.cols, ch = GRID.h / st.rows;
  return { x: GRID.x + (i % st.cols) * cw + cw / 2, y: GRID.y + Math.floor(i / st.cols) * ch + ch / 2, w: cw - 8, h: ch - 8 };
};

function plume(r: Rng): Plume { return { base: Math.floor(r() * 6), stripes: Math.floor(r() * 4), tip: Math.floor(r() * 4), spot: r() < 0.4 }; }

function create(setup: SimSetup): Sim<PairsState> {
  const r = makeRng(setup.seed);
  const b = base(setup, 60);
  const sp = pace(setup), w = win(setup);
  const st: PairsState = { ...b, cards: [], cols: 3, rows: 4, first: null, second: null, shut: 0, board: 0, peek: 0, mimics: 0, boards: 0, clearT: 0 };
  function deal() {
    const sizes = [[3, 4], [4, 4], [4, 5], [4, 5]];
    const [cols, rows] = sizes[Math.min(3, st.board)];
    st.cols = cols; st.rows = rows;
    const pairs = (cols * rows) / 2;
    const used = new Set<string>(); const list: Plume[] = [];
    while (list.length < pairs - 1) { const p = plume(r); if (!used.has(keyOf(p))) { used.add(keyOf(p)); list.push(p); } }
    // the near-twin: same feather, one stripe more (or a different tip)
    const src = list[Math.floor(r() * list.length)];
    let twin: Plume = r() < 0.5 ? { ...src, stripes: (src.stripes + 1) % 4 } : { ...src, tip: (src.tip + 1) % 4 };
    if (used.has(keyOf(twin))) twin = { ...src, spot: !src.spot };
    list.push(twin);
    const cards: Card[] = [];
    for (const p of list) for (let k = 0; k < 2; k++) cards.push({ plume: p, key: keyOf(p), open: false, done: false, mimic: p === twin || p === src });
    for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
    st.cards = cards; st.first = st.second = null;
    st.peek = (setup.affinity ? 1.2 : 0.7) * Math.min(1.5, w); // everyone gets a short look; patterned birds a longer one
    st.clearT = st.t; st.board++;
  }
  deal();
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    if (st.peek > 0) { st.peek -= dt; return; }
    if (st.shut > 0) { st.shut -= dt; if (st.shut <= 0) { for (const i of [st.first, st.second]) if (i != null) st.cards[i].open = false; st.first = st.second = null; } return; }
    if (!inp.justDown) return;
    const x = inp.x * 360, y = inp.y * 480;
    const i = st.cards.findIndex((_, k) => { const c = cellAt(st, k); return Math.abs(c.x - x) <= c.w / 2 + 3 && Math.abs(c.y - y) <= c.h / 2 + 3; });
    if (i < 0 || st.cards[i].open || st.cards[i].done) return;
    st.cards[i].open = true; st.fx.push({ k: 'tick', x, y });
    if (st.first == null) { st.first = i; return; }
    st.second = i;
    const a = st.cards[st.first], c = st.cards[i], at = cellAt(st, i);
    if (a.key === c.key) {
      a.done = c.done = true;
      judge(st, 'perfect', { perfect: 100, good: 50 }, at.x, at.y, a.mimic ? 'NEAR-TWIN!' : 'MATCH!');
      if (a.mimic && st.cards.filter((k) => k.mimic).every((k) => k.done)) { st.mimics++; st.raw += 100; st.fx.push({ k: 'moment', x: 180, y: 250, text: 'MIMIC SPOTTED' }); }
      st.first = st.second = null;
      if (st.cards.every((k) => k.done)) {
        const bonus = Math.max(80, Math.round(300 - (st.t - st.clearT) * 8 * sp));
        st.raw += bonus; st.boards++; st.fx.push({ k: 'big', x: 180, y: 250, text: `BOARD CLEAR +${bonus}` });
        deal();
      }
    } else { judge(st, 'miss', { perfect: 0, good: 0 }, at.x, at.y, a.mimic && c.mimic ? 'NEAR-TWINS!' : 'NOT A PAIR', false); st.shut = 0.65 / sp; }
  }
  return {
    state: st, update, done: () => st.done, hud: () => hudOf(st, { objective: st.peek > 0 ? 'Memorise…' : `Board ${st.board} · ${st.cards.filter((c) => c.done).length / 2}/${st.cards.length / 2} pairs` }),
    result: () => rawRun(st, st.mimics >= st.boards && st.boards >= 2 && st.misses <= st.boards * 2, [
      { label: 'Boards cleared', value: String(st.boards) }, { label: 'Mimics spotted', value: String(st.mimics) },
      { label: 'Pairs / wrong flips', value: `${st.perfects} / ${st.misses}` }, { label: 'Longest streak', value: String(st.maxCombo) },
    ]),
  };
}

export const def: GameDef<PairsState> = {
  create,
  factor: (s) => (s.difficulty === 'rookie' ? 0.7 : 0.8),
  bot: (p, r) => {
    const away = lapses(p, r); const seen = new Map<number, string>(); let cd = 0, board = 0;
    return (st, dt) => {
      if (st.board !== board) { board = st.board; seen.clear(); if (st.peek > 0) st.cards.forEach((c, i) => { if (r() > p.err * 4) seen.set(i, c.key); }); }
      for (const i of [st.first, st.second]) if (i != null && r() > p.err * 2.5) seen.set(i, st.cards[i].key);
      cd -= dt;
      if (away(dt) || cd > 0 || st.peek > 0 || st.shut > 0) return NO_INPUT;
      cd = p.react + 0.4; // nobody flips cards faster than this
      const tap = (i: number) => { const c = cellAt(st, i); return press(c.x / 360, c.y / 480); };
      const open = (i: number) => !st.cards[i].done && !st.cards[i].open;
      const confuse = (k: string, i: number) => st.cards[i].mimic && r() < p.err * 2; // near-twins fool the eye
      if (st.first == null) {
        for (const [i, k] of seen) for (const [j, k2] of seen) if (i < j && k === k2 && open(i) && open(j)) return tap(i);
        const unknown = st.cards.map((_, i) => i).filter((i) => open(i) && !seen.has(i));
        return tap(unknown.length ? unknown[Math.floor(r() * unknown.length)] : st.cards.findIndex((_, i) => open(i)));
      }
      const want = st.cards[st.first].key;
      for (const [j, k] of seen) if (j !== st.first && open(j) && (k === want || confuse(k, j))) return tap(j);
      const unknown = st.cards.map((_, i) => i).filter((i) => open(i) && !seen.has(i));
      return tap(unknown.length ? unknown[Math.floor(r() * unknown.length)] : st.cards.findIndex((_, i) => open(i)));
    };
  },
};
