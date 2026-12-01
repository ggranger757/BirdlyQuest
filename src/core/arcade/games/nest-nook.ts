// Nest & Nook: a slot glows; tap (or drag) the matching piece from the tray before it blows away. Twigs go in the
// rim, moss and feathers in the soft cup. Fill a ring to weave it. When the rain comes, loose pieces wash out.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, hudOf, judge, lapses, pace, press, rawRun, say, tick, win, dense, type Base, type GameDef } from '../sim';
import { between, makeRng } from '../rng';

export type Piece = 'twig' | 'moss' | 'feather';
export interface Slot { x: number; y: number; kind: 'twig' | 'soft'; fill: Piece | null; loose: boolean }
export interface NestState extends Base {
  slots: Slot[]; glow: number; glowT: number; tray: Piece[]; held: number | null; hx: number; hy: number;
  ring: number; weaves: number; soft: number; rain: boolean; limit: number; fast: number;
}
export const CENTER = { x: 180, y: 214 };
export const TRAY_Y = 420, TRAY_X = [80, 180, 280];
const fits = (p: Piece, s: Slot) => (s.kind === 'twig' ? p === 'twig' : p !== 'twig');

function create(setup: SimSetup): Sim<NestState> {
  const r = makeRng(setup.seed);
  const b = base(setup, 75);
  const sp = pace(setup), w = win(setup);
  const st: NestState = { ...b, slots: [], glow: 0, glowT: 0, tray: [], held: null, hx: 0, hy: 0, ring: 0, weaves: 0, soft: 0, rain: false,
    limit: 1.9 / sp / Math.sqrt(dense(setup)), fast: 0.75 * w };
  const newRing = () => {
    // v1.58: a bigger nest so every piece reads at a glance (pieces are drawn at 3x)
    const n = Math.min(12, 8 + st.ring * 2), rx = Math.min(146, 100 + st.ring * 14), ry = Math.min(76, 52 + st.ring * 7);
    st.slots = Array.from({ length: n }, (_, i) => {
      const a = Math.PI * (0.05 + 0.9 * (i / (n - 1)));
      const soft = i % 3 === 1;
      return { x: CENTER.x - Math.cos(a) * rx * (soft ? 0.62 : 1), y: CENTER.y + Math.sin(a) * ry * (soft ? 0.55 : 1) - (soft ? 8 : 0), kind: soft ? 'soft' : 'twig', fill: null, loose: false } as Slot;
    });
    st.ring++;
  };
  const pickGlow = () => {
    const open = st.slots.map((s, i) => (s.fill ? -1 : i)).filter((i) => i >= 0);
    st.glow = open[Math.floor(r() * open.length)] ?? -1; st.glowT = 0;
    st.fx.push({ k: 'tick', x: 0, y: 0 });
    // fairness: the tray always holds a piece that fits
    if (st.glow >= 0 && !st.tray.some((p) => fits(p, st.slots[st.glow]))) st.tray[Math.floor(r() * 3)] = st.slots[st.glow].kind === 'twig' ? 'twig' : r() < 0.5 ? 'moss' : 'feather';
  };
  const draw = (): Piece => { const u = r(); return u < 0.55 ? 'twig' : u < 0.8 ? 'moss' : 'feather'; };
  st.tray = [draw(), draw(), draw()];
  newRing(); pickGlow();

  function place(ti: number, si: number) {
    const s = st.slots[si], p = st.tray[ti];
    if (!s || s.fill) return;
    s.fill = p;
    const ok = fits(p, s);
    if (ok) {
      if (s.kind === 'soft') st.soft++;
      judge(st, si === st.glow && st.glowT <= st.fast ? 'perfect' : 'good', { perfect: 50, good: 30 }, s.x, s.y);
    } else { s.loose = true; judge(st, 'miss', { perfect: 0, good: 0 }, s.x, s.y, 'LOOSE', false); }
    st.tray[ti] = draw();
    if (st.slots.every((x) => x.fill)) {
      const tight = st.slots.every((x) => !x.loose);
      st.raw += tight ? 150 : 60; if (tight) st.weaves++;
      st.fx.push({ k: tight ? 'moment' : 'big', x: CENTER.x, y: CENTER.y - 40, text: tight ? 'WOVEN!' : 'RING DONE' });
      newRing(); pickGlow(); return;
    }
    if (si === st.glow) st.glow = -2; // filled: wait for the next beat
  }

  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    st.glowT += dt;
    if (!st.rain && st.t >= st.seconds * 0.7) {
      st.rain = true; say(st, 'Rain! Loose pieces wash out.');
      for (const s of st.slots) if (s.loose) { s.fill = null; s.loose = false; st.raw = Math.max(0, st.raw - 20); st.fx.push({ k: 'bump', x: s.x, y: s.y, text: '-20' }); }
      pickGlow();
    }
    const x = inp.x * 360, y = inp.y * 480;
    if (inp.justDown) {
      const ti = TRAY_X.findIndex((tx) => Math.abs(tx - x) < 56 && Math.abs(TRAY_Y - y) < 50);
      if (ti >= 0) { st.held = ti; st.hx = x; st.hy = y; }
      else st.fx.push({ k: 'stray', x, y });
    }
    if (st.held != null && inp.down) { st.hx = x; st.hy = y; }
    if (st.held != null && (inp.justUp || !inp.down)) {
      const ti = st.held; st.held = null;
      // a tap sends the piece to the glowing slot; a drag drops it on the nearest empty slot (generous: 56 px)
      if ((inp.travel ?? 0) < 0.06 || Math.abs(y - TRAY_Y) < 40) { if (st.glow >= 0) place(ti, st.glow); }
      else {
        let best = -1, bd = 56;
        st.slots.forEach((s, i) => { if (s.fill) return; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = i; } });
        if (best >= 0) place(ti, best);
      }
    }
    // a steady beat: each slot glows for one beat; if it is still empty, its twig blows away
    if (st.glowT > st.limit) {
      if (st.glow >= 0 && !st.slots[st.glow].fill) judge(st, 'miss', { perfect: 0, good: 0 }, st.slots[st.glow].x, st.slots[st.glow].y, 'BLEW AWAY');
      pickGlow();
    }
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: st.glow >= 0 ? (st.slots[st.glow].kind === 'twig' ? 'Glowing rim: a TWIG' : 'Glowing cup: MOSS or FEATHER') : 'Nice! Wait for the next glow…' }),
    result: () => rawRun(st, st.weaves >= 4 && st.soft >= 3 && st.misses === 0, [
      { label: 'Rings woven', value: String(st.weaves) }, { label: 'Soft pieces', value: String(st.soft) },
      { label: 'Perfect / good / miss', value: `${st.perfects} / ${st.goods} / ${st.misses}` }, { label: 'Longest combo', value: String(st.maxCombo) },
    ]),
  };
}

export const def: GameDef<NestState> = {
  create,
  bot: (p, r) => {
    const away = lapses(p, r); let seen = -1, at = 0;
    return (st, dt) => {
      if (away(dt) || st.glow < 0) return NO_INPUT;
      if (st.glow !== seen || st.glowT < dt) { seen = st.glow; at = 0.2 + p.react * 1.5 + Math.abs(between(r, -1, 1)) * p.err * 8; }
      if (st.glowT < at || st.glowT - dt >= at) return NO_INPUT;
      const want = st.slots[st.glow];
      let ti = st.tray.findIndex((x) => fits(x, want));
      if (r() < p.err * 1.5) ti = Math.floor(r() * 3);
      const i = press(TRAY_X[ti] / 360, TRAY_Y / 480);
      return i;
    };
  },
};
