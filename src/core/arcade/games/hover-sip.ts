// Hover Sip: flowers open across a breezy meadow. Hold to hover where your finger is (your bird lags a little, like
// real hovering); stay inside the bloom while the sip meter fills. Gusts push you off. Leave once and it's a good sip;
// stay put the whole time for a perfect bloom.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, hudOf, judge, lapses, pace, rawRun, tick, win, type Base, type GameDef } from '../sim';
import { between, clamp, makeRng } from '../rng';

export interface Flower { id: number; x: number; y: number; r: number; born: number; life: number; fill: number; leaves: number; was: boolean; hue: number }
export interface HoverState extends Base { x: number; y: number; vx: number; vy: number; wx: number; wy: number; windT: number; flower: Flower | null; gap: number; blooms: number; rate: number; nextId: number }

function create(setup: SimSetup): Sim<HoverState> {
  const r = makeRng(setup.seed);
  const b = base(setup, 60);
  const sp = pace(setup), w = win(setup), d = dense(setup);
  const st: HoverState = { ...b, x: 180, y: 240, vx: 0, vy: 0, wx: 0, wy: 0, windT: 2, flower: null, gap: 0.8, blooms: 0, rate: (1 / 1.5) * (setup.affinity ? 1.1 : 1), nextId: 1 };
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    st.windT -= dt;
    if (st.windT <= 0) { st.windT = between(r, 0.8, 2) / sp; const a = r() * Math.PI * 2, m = between(r, 90, 210) * Math.sqrt(sp * d); st.wx = Math.cos(a) * m; st.wy = Math.sin(a) * m * 0.6; }
    const tx = inp.down ? clamp(inp.x * 360, 20, 340) : st.x, ty = inp.down ? clamp(inp.y * 480, 60, 440) : st.y;
    st.vx += ((tx - st.x) * 9 - st.vx * 4.5 + st.wx) * dt;
    st.vy += ((ty - st.y) * 9 - st.vy * 4.5 + st.wy) * dt;
    st.x = clamp(st.x + st.vx * dt, 16, 344); st.y = clamp(st.y + st.vy * dt, 40, 450);
    if (!st.flower) {
      st.gap -= dt;
      if (st.gap <= 0 && st.t < st.seconds - 1.5) st.flower = { id: st.nextId++, x: between(r, 50, 310), y: between(r, 150, 390), r: 14 * (0.85 + 0.15 * w), born: st.t, life: 4.2 / sp, fill: 0, leaves: 0, was: false, hue: Math.floor(r() * 3) };
      return;
    }
    const f = st.flower;
    const inside = Math.hypot(st.x - f.x, st.y - (f.y - 10)) <= f.r;
    if (inside) { f.fill += st.rate * dt; if (!f.was && f.fill > 0.02) st.fx.push({ k: 'tick', x: f.x, y: f.y }); }
    else if (f.was && f.fill > 0.05) {
      if (st.tokens > 0) { st.tokens--; st.saved++; st.fx.push({ k: 'token', x: st.x, y: st.y, text: 'STEADY!' }); }
      else f.leaves++;
    }
    f.was = inside;
    if (f.fill >= 1) {
      const j = judge(st, f.leaves === 0 ? 'perfect' : f.leaves <= 2 ? 'good' : 'miss', { perfect: 150, good: 80 }, f.x, f.y - 20, f.leaves === 0 ? 'PERFECT BLOOM' : 'SIP!');
      if (j === 'perfect') st.blooms++;
      st.raw += Math.max(0, Math.round(60 - (st.t - f.born) * 20));
      st.flower = null; st.gap = between(r, 0.3, 0.7);
    } else if (st.t - f.born > f.life) { judge(st, 'miss', { perfect: 0, good: 0 }, f.x, f.y, 'WILTED'); st.flower = null; st.gap = 0.4; }
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: st.flower ? `Sip ${Math.round(Math.min(1, st.flower.fill) * 100)}%` : `Perfect blooms ${st.blooms}` }),
    result: () => rawRun(st, st.blooms >= 10, [
      { label: 'Perfect blooms', value: String(st.blooms) }, { label: 'Perfect / good / wilted', value: `${st.perfects} / ${st.goods} / ${st.misses}` }, { label: 'Longest streak', value: String(st.maxCombo) },
    ]),
  };
}

export const def: GameDef<HoverState> = {
  create,
  factor: (s) => ({ rookie: 1.12, pro: 1.08, champion: 1.04 })[s.difficulty],
  bot: (p, r) => {
    const away = lapses(p, r); let nx = 0, ny = 0, think = 0;
    return (st, dt) => {
      if (away(dt)) return NO_INPUT;
      const f = st.flower;
      if (!f) return { ...NO_INPUT, down: true, x: st.x / 360, y: st.y / 480 };
      think -= dt;
      if (think <= 0) { think = p.react; nx = between(r, -1, 1) * p.err * 140; ny = between(r, -1, 1) * p.err * 140; }
      // lean into the wind: a skilled hoverer holds the finger upwind
      const lean = (1 - p.err * 5) / 14;
      return { ...NO_INPUT, down: true, x: clamp(f.x + nx - st.wx * lean, 0, 360) / 360, y: clamp(f.y - 10 + ny - st.wy * lean, 0, 480) / 480 };
    };
  },
};
