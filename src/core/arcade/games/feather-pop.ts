// Feather Pop (v1.66, Waterside Cup): a heap of loose feathers in a 7×9 grid. Tap a group of two or more touching
// feathers of the same colour to preen them away; the rest fall and new ones drift in from the top. Bigger groups score
// far more (points grow with the square of the group). A lone feather can't be popped: tapping one ends your streak.
// Four colours at first, five from the middle of the run (sooner at higher levels).
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, hudOf, judge, lapses, rawRun, say, tick, type Base, type GameDef } from '../sim';
import { between, makeRng } from '../rng';

export const COLS = 7, ROWS = 9, CELL = 46, GRID_X = (360 - COLS * CELL) / 2, GRID_Y = 52;
export interface Cell { c: number; id: number; drop: number }   // colour 0..4, a stable id, and how far it's still falling (px)
export interface PopState extends Base {
  grid: (Cell | null)[];        // row-major, row 0 at the top
  colours: number; popped: number; biggest: number; lonely: number;
  flash: { cells: number[]; c: number; t: number } | null;
}
const at = (col: number, row: number) => row * COLS + col;

/** The connected same-colour group containing cell i. */
export function groupAt(grid: (Cell | null)[], i: number): number[] {
  const c = grid[i]?.c; if (c == null) return [];
  const seen = new Set([i]), stack = [i];
  while (stack.length) {
    const k = stack.pop()!, col = k % COLS, row = (k / COLS) | 0;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = col + dc, nr = row + dr; if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
      const n = at(nc, nr); if (!seen.has(n) && grid[n]?.c === c) { seen.add(n); stack.push(n); }
    }
  }
  return [...seen];
}

function create(setup: SimSetup): Sim<PopState> {
  const r = makeRng(setup.seed);
  const d = dense(setup);
  let id = 1;
  const st: PopState = { ...base(setup, 60), grid: [], colours: 4, popped: 0, biggest: 0, lonely: 0, flash: null };
  const fresh = (): Cell => ({ c: Math.floor(r() * st.colours), id: id++, drop: 0 });
  for (let i = 0; i < COLS * ROWS; i++) st.grid.push(fresh());
  say(st, 'Tap a group of matching feathers!', 2.6);
  const fiveAt = st.seconds * Math.max(0.2, 0.55 - 0.35 * (d - 1) / 0.3);

  /** Pop a group, let the column contents fall, and fill from the top. */
  function pop(cells: number[]) {
    for (const k of cells) st.grid[k] = null;
    for (let col = 0; col < COLS; col++) {
      let write = ROWS - 1;
      for (let row = ROWS - 1; row >= 0; row--) {
        const cell = st.grid[at(col, row)];
        if (cell) { if (write !== row) { cell.drop += (write - row) * CELL; st.grid[at(col, write)] = cell; st.grid[at(col, row)] = null; } write--; }
      }
      for (let row = write; row >= 0; row--) { const n = fresh(); n.drop = (write + 1) * CELL + between(r, 0, 10); st.grid[at(col, row)] = n; }
    }
  }
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    if (st.colours === 4 && st.t >= fiveAt) { st.colours = 5; say(st, 'A new colour drifts in!', 1.6); }
    for (const cell of st.grid) if (cell && cell.drop > 0) cell.drop = Math.max(0, cell.drop - dt * 900);
    if (st.flash) { st.flash.t -= dt; if (st.flash.t <= 0) st.flash = null; }
    if (!inp.justDown) return;
    const col = Math.floor((inp.x * 360 - GRID_X) / CELL), row = Math.floor((inp.y * 480 - GRID_Y) / CELL);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return;
    const i = at(col, row), cell = st.grid[i];
    if (!cell || cell.drop > CELL * 0.5) return;               // still falling: ignore the tap
    const g = groupAt(st.grid, i);
    const x = GRID_X + (col + 0.5) * CELL, y = GRID_Y + (row + 0.5) * CELL;
    if (g.length < 2) { st.lonely++; judge(st, 'miss', { perfect: 0, good: 0 }, x, y, 'ALL ALONE'); return; }
    const n = g.length;
    st.popped += n; st.biggest = Math.max(st.biggest, n);
    st.flash = { cells: g, c: cell.c, t: 0.18 };
    const pts = 4 * n * n + 6 * n;
    judge(st, n >= 5 ? 'perfect' : 'good', { perfect: pts, good: pts }, x, y, n >= 10 ? `PREENED ${n}!` : n >= 5 ? `${n}!` : undefined);
    pop(g);
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: `Feathers ${st.popped} · biggest ${st.biggest}` }),
    result: () => rawRun(st, st.biggest >= 10, [
      { label: 'Feathers preened', value: String(st.popped) }, { label: 'Biggest group', value: String(st.biggest) }, { label: 'Lonely taps', value: String(st.lonely) },
    ]),
  };
}

export const def: GameDef<PopState> = {
  create,
  factor: 0.7,   // the flawless bot sees the biggest group instantly
  // the bot looks for groups (a better player spots bigger ones), then taps after a "thinking" delay
  bot: (p, r) => {
    const away = lapses(p, r); let wait = 0.3;
    return (st, dt) => {
      if (away(dt)) return NO_INPUT;
      wait -= dt; if (wait > 0) return NO_INPUT;
      if (st.grid.some((c) => c && c.drop > CELL * 0.5)) return NO_INPUT;
      const seen = new Set<number>(), groups: number[][] = [], singles: number[] = [];
      for (let i = 0; i < st.grid.length; i++) { if (seen.has(i)) continue; const g = groupAt(st.grid, i); g.forEach((k) => seen.add(k)); if (g.length >= 2) groups.push(g); else singles.push(i); }
      if (!groups.length) return NO_INPUT;
      groups.sort((a, b) => b.length - a.length);
      // a less skilled player settles for a smaller group sooner; a novice now and then taps a lone feather
      const pickFrom = Math.max(1, Math.round(1 + p.err * 40));
      const g = groups[Math.min(groups.length - 1, Math.floor(r() * Math.min(pickFrom, groups.length)))];
      wait = 0.25 + p.react * 2 + between(r, 0, p.react * 1.5) + (g.length >= 6 ? 0.15 : 0);
      let k = g[Math.floor(r() * g.length)];
      if (singles.length && r() < p.err * 0.6) k = singles[Math.floor(r() * singles.length)];
      const col = k % COLS, row = (k / COLS) | 0;
      return { ...NO_INPUT, down: true, justDown: true, tap: true, x: (GRID_X + (col + 0.5) * CELL) / 360, y: (GRID_Y + (row + 0.5) * CELL) / 480 };
    };
  },
};
