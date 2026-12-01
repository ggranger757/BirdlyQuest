// Parallax scenes for the Flight Circuit: the same layered backgrounds as Bird Homes (public/bg/<id>/N.png, back
// to front). At most three scenes stay decoded; the least recently used goes first (never the current one).
import { SCENES, type SceneDef } from '../../render/diorama';

export interface SceneArt { def: SceneDef; layers: HTMLImageElement[]; ready: boolean }
const cache = new Map<string, SceneArt>();

export function loadScene(id: string): SceneArt {
  const hit = cache.get(id);
  if (hit) { cache.delete(id); cache.set(id, hit); return hit; }
  const def = SCENES[id] ?? SCENES.valley;
  const art: SceneArt = { def, layers: [], ready: false };
  let left = def.layers;
  for (let i = 0; i < def.layers; i++) {
    const img = new Image();
    img.decoding = 'async';
    const done = () => { if (--left <= 0) art.ready = true; };
    img.onload = done; img.onerror = done;
    img.src = `bg/${def.id}/${i}.png`; // relative, like Bird Homes
    art.layers.push(img);
  }
  cache.set(id, art);
  while (cache.size > 3) {
    const oldest = cache.keys().next().value!;
    if (oldest === id) break;
    cache.delete(oldest);
  }
  return art;
}

/**
 * Draw a scene to cover a w×h view. Layers scroll at 0.06 + 0.14·i of camX (front fastest, capped at 1.4),
 * tiling horizontally. `reduced` halves every speed. `haze` tints the back layers for depth.
 */
export function drawParallax(ctx: CanvasRenderingContext2D, art: SceneArt, camX: number, w: number, h: number, opts: { reduced?: boolean; haze?: string; fit?: 'cover' | 'height'; yShift?: number } = {}) {
  const { def, layers } = art;
  const scale = h / def.h;
  const lw = def.w * scale;
  const n = layers.length;
  for (let i = 0; i < n; i++) {
    const img = layers[i];
    if (!img.complete || !img.naturalWidth) continue;
    const speed = Math.min(1.4, 0.06 + 0.14 * i * (6 / Math.max(6, n))) * (opts.reduced ? 0.5 : 1);
    let off = (camX * speed) % lw; if (off < 0) off += lw;
    for (let x = -off; x < w; x += lw) ctx.drawImage(img, Math.round(x), Math.round(opts.yShift ?? 0), Math.ceil(lw) + 1, Math.ceil(h));
    if (opts.haze && i === Math.floor(n / 3)) { ctx.globalAlpha = 0.12; ctx.fillStyle = opts.haze; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
  }
}
