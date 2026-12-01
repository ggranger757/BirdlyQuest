// Bird atlas + drawing helpers for the Flight Circuit canvas. Each bird's 16 frames are drawn once into small
// offscreen canvases and reused with drawImage (the existing drawFrame uses putImageData, which is too slow for a
// flock at 60 fps). Cache: 24 birds, least recently used goes first.
import type { Species } from '../../data/types';
import { renderFrames } from '../../core/pixel/sprite';
import { frameImage } from '../components';

export const FRAME = { idle: 0, blink: 4, flick: 5, peck: 6, hop: 7, fly: 8 } as const;
export type Atlas = HTMLCanvasElement[];

const cache = new Map<string, Atlas>();
export function makeAtlas(sp: Species, parts?: number[], silhouette = false): Atlas {
  const key = `${sp.id}|${parts?.join(',') ?? ''}|${silhouette ? 's' : ''}`;
  const hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  const frames = renderFrames(sp, parts, { silhouette });
  const atlas = frames.map((f) => {
    const c = document.createElement('canvas'); c.width = 32; c.height = 32;
    c.getContext('2d')!.putImageData(frameImage(f), 0, 0);
    return c;
  });
  cache.set(key, atlas);
  while (cache.size > 24) cache.delete(cache.keys().next().value!);
  return atlas;
}

/** Draw one frame centred on (x, y). Tilt in degrees; never rotate in 90° steps. */
export function drawBird(ctx: CanvasRenderingContext2D, atlas: Atlas, frame: number, x: number, y: number, scale = 2, flip = false, tilt = 0, alpha = 1, squashX = 1) {
  const img = atlas[Math.max(0, Math.min(atlas.length - 1, frame))];
  if (!img) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(x), Math.round(y));
  if (tilt) ctx.rotate((tilt * Math.PI) / 180);
  ctx.scale((flip ? -1 : 1) * scale * squashX, scale);
  ctx.drawImage(img, -16, -16);
  ctx.restore();
}

/** flight frame for a time in ms */
export const flyFrame = (ms: number, per = 62) => FRAME.fly + (Math.floor(ms / per) % 8);
export const idleFrame = (ms: number) => FRAME.idle + (Math.floor(ms / 220) % 4);

// ─── tiny pixel helpers (integer coordinates, no shadows, no filters) ───
export function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
/** a four-point star (the "perfect" / "valuable" shape) */
export function star4(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) {
  x = Math.round(x); y = Math.round(y);
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.3, y - r * 0.3); ctx.lineTo(x + r, y); ctx.lineTo(x + r * 0.3, y + r * 0.3);
  ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.3, y + r * 0.3); ctx.lineTo(x - r, y); ctx.lineTo(x - r * 0.3, y - r * 0.3);
  ctx.closePath(); ctx.fill();
}

// ─── particles: a fixed pool of 128, no allocation per frame ───
export interface Particle { on: boolean; x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; shape: 0 | 1 } // 0 square, 1 star
export class Particles {
  pool: Particle[] = Array.from({ length: 128 }, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: '#fff', shape: 0 as 0 | 1 }));
  burst(x: number, y: number, n: number, color: string, speed = 90, shape: 0 | 1 = 0, life = 0.5) {
    for (const p of this.pool) {
      if (n <= 0) break;
      if (p.on) continue;
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6); // cosmetic only: not game logic
      p.on = true; p.x = x; p.y = y; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.life = p.max = life * (0.6 + Math.random() * 0.4);
      p.size = shape ? 4 : 2 + (Math.random() < 0.5 ? 1 : 0); p.color = color; p.shape = shape; n--;
    }
  }
  step(dt: number, dx = 0) {
    for (const p of this.pool) {
      if (!p.on) continue;
      p.life -= dt; if (p.life <= 0) { p.on = false; continue; }
      p.x += (p.vx + dx) * dt; p.y += p.vy * dt; p.vy += 120 * dt;
    }
  }
  draw(ctx: CanvasRenderingContext2D) {
    for (const p of this.pool) {
      if (!p.on) continue;
      ctx.globalAlpha = Math.min(0.85, p.life / p.max + 0.2);
      if (p.shape) star4(ctx, p.x, p.y, p.size, p.color); else px(ctx, p.x, p.y, p.size, p.size, p.color);
    }
    ctx.globalAlpha = 1;
  }
  clear() { for (const p of this.pool) p.on = false; }
}
