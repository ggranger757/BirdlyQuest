// Murmuration: lead a flock through the evening sky and pour it into shapes. While you hold, the flock follows your
// finger and draws tight; let go and it loosens into a cloud where it is. Fling it too fast and the edges scatter.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, diffIndex, hudOf, judge, lapses, pace, rawRun, say, tick, win, type Base, type GameDef } from '../sim';
import { between, clamp, makeRng } from '../rng';

export interface Gate { x: number; y: number; kind: 'ball' | 'cloud'; size: number; born: number; life: number; hold: number }
export interface MurmState extends Base {
  n: number; pos: Float32Array; vel: Float32Array; off: Float32Array; lx: number; ly: number; spread: number; cohesion: number;
  gate: Gate | null; matched: number; scatters: number; gap: number; cx: number; cy: number; size: number; down: boolean;
}

function create(setup: SimSetup): Sim<MurmState> {
  const r = makeRng(setup.seed);
  const di = diffIndex(setup), sp = pace(setup), w = win(setup);
  const n = [30, 40, 50][di];
  const b = base(setup, 75);
  const st: MurmState = { ...b, n, pos: new Float32Array(n * 2), vel: new Float32Array(n * 2), off: new Float32Array(n * 2), lx: 180, ly: 260, spread: 1, cohesion: 1,
    gate: null, matched: 0, scatters: 0, gap: 1.2, cx: 180, cy: 260, size: 40, down: false };
  for (let i = 0; i < n; i++) {
    const a = i * 2.399, d = Math.sqrt((i + 0.5) / n); // a sunflower spiral: an even disc
    st.off[i * 2] = Math.cos(a) * d * 46; st.off[i * 2 + 1] = Math.sin(a) * d * 30;
    st.pos[i * 2] = 180 + st.off[i * 2]; st.pos[i * 2 + 1] = 260 + st.off[i * 2 + 1];
  }
  const decay = setup.affinity ? 0.85 : 1;
  const tol = 0.2 * Math.min(1.15, w);
  function spawn() {
    const kind = r() < 0.5 ? 'ball' : 'cloud';
    st.gate = { x: between(r, 80, 280), y: between(r, 110, 400), kind, size: kind === 'ball' ? 14 : 31, born: st.t, life: (6 / sp) / Math.sqrt(dense(setup)), hold: 0 };
  }
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    st.down = inp.down;
    const speedCap = 300 * sp;
    let lsp = 0;
    if (inp.down) {
      const tx = clamp(inp.x * 360, 30, 330), ty = clamp(inp.y * 480, 60, 440);
      const dx = tx - st.lx, dy = ty - st.ly, d = Math.hypot(dx, dy), step = Math.min(d, speedCap * dt);
      if (d > 0) { st.lx += (dx / d) * step; st.ly += (dy / d) * step; }
      lsp = step / dt;
      st.spread = Math.max(0.45, st.spread - dt * 0.7);
    } else st.spread = Math.min(1.5, st.spread + dt * 0.45);
    // fast flings scatter the edges; a calm flock knits back together
    st.cohesion = clamp(st.cohesion - Math.max(0, lsp - 190 * sp) * dt * 0.012 * decay + dt * 0.18, 0, 1);
    if (st.cohesion < 0.25) {
      st.scatters++; st.cohesion = 0.75; st.spread = 1.6;
      if (st.tokens > 0) { st.tokens--; st.saved++; st.spread = 1; st.fx.push({ k: 'token', x: st.lx, y: st.ly, text: 'REFORMED' }); }
      else judge(st, 'miss', { perfect: 0, good: 0 }, st.lx, st.ly, 'SCATTERED');
    }
    // the birds: a spring to their slot around the leader, a little lag at the edges
    let sx = 0, sy = 0;
    for (let i = 0; i < st.n; i++) {
      const k = i * 2, lag = 0.6 + (i / st.n) * 0.4;
      const wob = Math.sin(st.t * 2 + i) * 3 * (2 - st.cohesion);
      const tx = st.lx + st.off[k] * st.spread + wob, ty = st.ly + st.off[k + 1] * st.spread + Math.cos(st.t * 1.7 + i) * 3;
      st.vel[k] += ((tx - st.pos[k]) * 9 * lag - st.vel[k] * 4) * dt;
      st.vel[k + 1] += ((ty - st.pos[k + 1]) * 9 * lag - st.vel[k + 1] * 4) * dt;
      st.pos[k] += st.vel[k] * dt; st.pos[k + 1] += st.vel[k + 1] * dt;
      sx += st.pos[k]; sy += st.pos[k + 1];
    }
    st.cx = sx / st.n; st.cy = sy / st.n;
    let rad = 0; for (let i = 0; i < st.n; i++) rad += Math.hypot(st.pos[i * 2] - st.cx, st.pos[i * 2 + 1] - st.cy);
    st.size = rad / st.n;
    // shape gates
    if (!st.gate) { st.gap -= dt; if (st.gap <= 0 && st.t < st.seconds - 3) spawn(); return; }
    const g = st.gate;
    const where = Math.hypot(st.cx - g.x, st.cy - g.y) / 26, shape = Math.abs(st.size - g.size) / g.size;
    if (where < 1 && shape < tol) {
      g.hold += dt;
      if (g.hold >= 0.8) {
        const q = where * 0.5 + shape / tol * 0.5;
        st.matched++;
        judge(st, q < 0.45 ? 'perfect' : 'good', { perfect: 120, good: 60 }, g.x, g.y, g.kind === 'ball' ? 'TIGHT BALL!' : 'SKY CLOUD!');
        st.raw += Math.max(0, Math.round(120 - (st.t - g.born) * 30)); // a quick, calm match is worth more
        st.fx.push({ k: 'moment', x: g.x, y: g.y });
        st.gate = null; st.gap = 0.8;
      }
    } else g.hold = Math.max(0, g.hold - dt * 2);
    if (st.gate && st.t - g.born > g.life) { judge(st, 'miss', { perfect: 0, good: 0 }, g.x, g.y, 'SHAPE FADED'); st.gate = null; st.gap = 0.6; }
  }
  say(st, 'Hold to lead and tighten. Let go to loosen.', 3);
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: st.gate ? (st.gate.kind === 'ball' ? 'Match: TIGHT BALL (hold)' : 'Match: WIDE CLOUD (let go)') : `Shapes ${st.matched}` }),
    result: () => rawRun(st, st.matched >= 8 && st.scatters === 0, [
      { label: 'Shapes matched', value: String(st.matched) }, { label: 'Scatters', value: String(st.scatters) },
      { label: 'Perfect / good / faded', value: `${st.perfects} / ${st.goods} / ${st.misses - st.scatters}` }, { label: 'Flock', value: `${st.n} starlings` },
    ]),
  };
}

export const def: GameDef<MurmState> = {
  create,
  factor: (s) => ({ rookie: 1.18, pro: 1.3, champion: 1.48 })[s.difficulty], // the flawless bot leads gently; quick, precise leaders can beat it
  bot: (p, r) => {
    const away = lapses(p, r); let fx = 180, fy = 260, nx = 0, ny = 0, think = 0;
    return (st, dt) => {
      if (away(dt)) return NO_INPUT;
      const g = st.gate;
      if (!g) return { ...NO_INPUT, down: true, x: st.lx / 360, y: st.ly / 480 };
      think -= dt; if (think <= 0) { think = p.react; nx = between(r, -1, 1) * p.err * 180; ny = between(r, -1, 1) * p.err * 180; }
      // glide the finger toward the gate at a calm speed (better birders are smoother)
      const tx = g.x + nx, ty = g.y + ny, d = Math.hypot(tx - fx, ty - fy), v = Math.min(188, 120 + (0.16 - p.err) * 430) * dt;
      if (d > v) { fx += ((tx - fx) / d) * v; fy += ((ty - fy) / d) * v; } else { fx = tx; fy = ty; }
      const near = Math.hypot(st.cx - g.x, st.cy - g.y) < 30;
      if (g.kind === 'cloud' && near && st.size < g.size * 0.95) return NO_INPUT; // let it spread out
      if (g.kind === 'cloud' && near) return NO_INPUT;
      return { ...NO_INPUT, down: true, x: fx / 360, y: fy / 480 };
    };
  },
};
