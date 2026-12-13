// Waterside Cup drawers (v1.66): Kingfisher Dive, Glacier Glide, Stork Stack, Feather Pop. Pixel sprites from
// sprites.ts on the 2-px grid, like every other Circuit drawer.
import type { DiveState } from '../../../core/arcade/games/kingfisher-dive';
import { FLOOR, HOVER_Y, SURFACE } from '../../../core/arcade/games/kingfisher-dive';
import type { GlideState } from '../../../core/arcade/games/glacier-glide';
import { BIRD_Y as GLIDE_Y, LANES as GLIDE_LANES } from '../../../core/arcade/games/glacier-glide';
import type { StackState } from '../../../core/arcade/games/stork-stack';
import { STICK_H } from '../../../core/arcade/games/stork-stack';
import type { PopState } from '../../../core/arcade/games/feather-pop';
import { CELL, COLS, GRID_X, GRID_Y } from '../../../core/arcade/games/feather-pop';
import { C, H, Kit, W, panel, px, text, type DrawEnv } from '../kit';
import { drawBird, idleFrame, FRAME } from '../render';
import { ART, blit } from '../sprites';
import type { Sim } from '../../../core/arcade/types';
import type { Drawer } from './hedgerow';

const g2 = (v: number) => Math.round(v / 2) * 2;

export function kingfisherDrawer(env: DrawEnv, sim: Sim<DiveState>): Drawer {
  const kit = new Kit(env.reduced);
  const reeds = Array.from({ length: 14 }, (_, i) => ({ x: i < 7 ? 4 + i * 6 : 300 + (i - 7) * 8, h: 30 + ((i * 17) % 34) }));
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, st.t * 3, 0.15);
    // the pond: banded water, a shimmering surface line, reeds and a sandy floor
    const bands = ['#2E7A9A', '#256A88', '#1E5A78', '#184C68', '#123E58', '#0E3248'];
    bands.forEach((c, i) => px(ctx, 0, SURFACE + i * ((H - SURFACE) / bands.length), W, Math.ceil((H - SURFACE) / bands.length) + 2, c));
    for (let x = 0; x < W; x += 8) px(ctx, x, SURFACE - 2 + (((x / 8) + Math.floor(kit.ms / 220)) % 3 === 0 ? 2 : 0), 6, 2, 'rgba(220,245,255,.8)');
    px(ctx, 0, FLOOR + 16, W, H - FLOOR - 16, '#5A4A2A');
    for (const r of reeds) { px(ctx, r.x, SURFACE - r.h + 30, 3, r.h, '#3E6A1E'); px(ctx, r.x - 1, SURFACE - r.h + 24, 5, 8, '#7A4A20'); }
    // fish: big (2x), facing the way they swim
    for (const f of st.fish) if (!f.done) blit(ctx, ART.fishK(f.kind), g2(f.x), g2(f.y), 2, { flip: f.vx > 0 });
    const dv = st.dive;
    if (!dv) {
      // a dotted aim line straight down from the beak: where a dive would go
      for (let y = HOVER_Y + 24; y < FLOOR; y += 14) px(ctx, g2(st.hover.x) - 1, y, 2, 6, y < SURFACE ? 'rgba(255,255,255,.35)' : 'rgba(190,235,255,.28)');
      drawBird(ctx, env.bird, Math.floor(kit.ms / 120) % 2 ? FRAME.fly : idleFrame(kit.ms), g2(st.hover.x), HOVER_Y, 2, st.hover.v < 0);
    } else {
      if (dv.y > SURFACE) for (let k = 0; k < 4; k++) px(ctx, g2(dv.x + ((k * 7) % 11) - 5), g2(dv.y - 20 - k * 16), 4, 4, 'rgba(220,245,255,.6)');
      drawBird(ctx, env.bird, FRAME.fly, g2(dv.x), g2(dv.y), 2, false);
      if (dv.got) blit(ctx, ART.fishK(dv.got.kind), g2(dv.x + 8), g2(dv.y + 10), 2);
      if (dv.y > SURFACE) px(ctx, g2(dv.x) - 16, g2(dv.y) - 16, 32, 32, 'rgba(40,120,170,.25)');
    }
    kit.end(ctx, dt);
  };
}

export function glacierDrawer(env: DrawEnv, sim: Sim<GlideState>): Drawer {
  const kit = new Kit(env.reduced);
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    // the glacier from above: snowbanks on the sides, streaks of ice racing past, faint lane marks
    px(ctx, 0, 0, W, H, '#CFE6F8');
    px(ctx, 0, 0, 34, H, '#F4FAFF'); px(ctx, W - 34, 0, 34, H, '#F4FAFF');
    px(ctx, 34, 0, 4, H, '#9AC0DE'); px(ctx, W - 38, 0, 4, H, '#9AC0DE');
    const off = st.dist % 64;
    for (let y = -64; y < H; y += 64) for (const x of [60, 140, 222, 300]) px(ctx, x, g2(y + off + (x % 3) * 18), 2, 22, 'rgba(255,255,255,.75)');
    for (const lx of [138, 222]) for (let y = -40; y < H; y += 40) px(ctx, lx, g2(y + (st.dist % 40)), 2, 16, 'rgba(120,160,200,.35)');
    for (const t of st.things) {
      if (t.done) continue;
      const x = GLIDE_LANES[t.lane], y = g2(t.y);
      if (t.kind === 'crack') blit(ctx, ART.iceCrack(), x, y, 2);
      else if (t.kind === 'drift') blit(ctx, ART.drift(), x, y, 2);
      else blit(ctx, ART.fishK(t.kind === 'goldfish' ? 'golden' : 'minnow'), x, y, 3);
    }
    // your bird on its belly: a shadow, spray behind, and a wobble when bumped
    const wob = st.stun > 0 ? Math.sin(kit.ms / 40) * 4 : 0;
    px(ctx, g2(st.x) - 18, GLIDE_Y + 14, 36, 6, 'rgba(60,100,140,.35)');
    for (let k = 0; k < 3; k++) px(ctx, g2(st.x) - 12 + k * 10, GLIDE_Y + 22 + ((Math.floor(kit.ms / 60) + k) % 3) * 6, 4, 4, 'rgba(255,255,255,.9)');
    drawBird(ctx, env.bird, st.stun > 0 ? FRAME.fly : idleFrame(kit.ms), g2(st.x + wob), GLIDE_Y, 2, false);
    kit.end(ctx, dt);
  };
}

export function storkDrawer(env: DrawEnv, sim: Sim<StackState>): Drawer {
  const kit = new Kit(env.reduced);
  const TONES = [['#8A5A2E', '#C08A4E', '#4E2E16'], ['#9A6A3E', '#D4A060', '#5A3A1C'], ['#7A4E26', '#B07A44', '#3E2410'], ['#A07848', '#D8AC70', '#5E4020']];
  const stick = (ctx: CanvasRenderingContext2D, cx: number, y: number, w: number, tone: number) => {
    const [b, l, d] = TONES[tone % 4], x = g2(cx - w / 2), ww = Math.max(4, g2(w));
    px(ctx, x, y, ww, STICK_H, '#17110A');
    px(ctx, x + 2, y + 2, ww - 4, STICK_H - 4, b);
    px(ctx, x + 2, y + 2, ww - 4, 2, l);
    px(ctx, x + 2, y + STICK_H - 4, ww - 4, 2, d);
    for (let k = x + 8; k < x + ww - 6; k += 14) px(ctx, k, y + 6, 6, 2, d);
  };
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, st.height * 2, 0.2);
    // the camera follows the top of the pile; while it's short, the rooftop and chimney show at the bottom
    const T = st.pile.length - 1, topY = 300, baseY = topY + T * STICK_H, shift = Math.max(0, 430 - baseY);
    const yOf = (i: number) => topY + (T - i) * STICK_H + shift;
    if (yOf(0) + STICK_H < H) {
      const cy = yOf(0) + STICK_H;
      px(ctx, 120, cy, 120, H - cy, '#8A3A2A'); for (let y = cy + 6; y < H; y += 10) px(ctx, 120, y, 120, 2, '#6A2A1E');
      px(ctx, 110, cy, 140, 8, '#5A5A62');
      px(ctx, 0, Math.min(H, cy + 30), W, H, '#6A2E24');
    }
    for (let i = Math.max(0, T - 16); i <= T; i++) { const y = yOf(i); if (y < H) stick(ctx, st.pile[i].x, y, st.pile[i].w, st.pile[i].tone); }
    for (const f of st.falling) stick(ctx, f.x, yOf(T) - STICK_H + f.y, f.w, f.tone);
    if (st.dropT <= 0) {
      const m = st.moving, y = yOf(T) - STICK_H - 34 + Math.round(Math.sin(kit.ms / 200) * 2) * 2;
      // a faint drop guide straight down to the pile
      for (let gy = y + STICK_H + 4; gy < yOf(T) - 2; gy += 8) px(ctx, g2(m.x) - 1, gy, 2, 4, 'rgba(255,255,255,.4)');
      // the bird flies above, holding the stick by its middle (drawn first so the stick stays in view)
      drawBird(ctx, env.bird, Math.floor(kit.ms / 120) % 2 ? FRAME.fly : idleFrame(kit.ms), g2(m.x), y - 30, 2, m.dir < 0);
      px(ctx, g2(m.x) - 1, y - 12, 2, 12, '#5A3A1C');
      stick(ctx, m.x, y, m.w, m.tone);
    }
    text(ctx, `${st.height}`, W - 30, 70, C.cream, 16);
    kit.end(ctx, dt);
  };
}

export function featherDrawer(env: DrawEnv, sim: Sim<PopState>): Drawer {
  const kit = new Kit(env.reduced);
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, st.t * 2, 0.2);
    panel(ctx, GRID_X - 6, GRID_Y - 6, COLS * CELL + 12, 9 * CELL + 12, 'rgba(18,30,36,.82)');
    const flash = st.flash ? new Set(st.flash.cells) : null;
    st.grid.forEach((cell, i) => {
      if (!cell) return;
      const col = i % COLS, row = (i / COLS) | 0;
      const x = GRID_X + col * CELL + CELL / 2, y = GRID_Y + row * CELL + CELL / 2 - cell.drop;
      if (y < GRID_Y - CELL) return;
      px(ctx, GRID_X + col * CELL + 2, g2(y - CELL / 2 + 2), CELL - 4, CELL - 4, (col + row) % 2 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.09)');
      blit(ctx, ART.featherC(cell.c), g2(x), g2(y), 2);
    });
    if (flash && st.flash) for (const k of flash) { const col = k % COLS, row = (k / COLS) | 0; px(ctx, GRID_X + col * CELL + 4, GRID_Y + row * CELL + 4, CELL - 8, CELL - 8, 'rgba(255,255,255,.55)'); }
    kit.end(ctx, dt);
  };
}
