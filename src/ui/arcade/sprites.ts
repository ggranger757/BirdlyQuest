// Flight Circuit pixel art. Every object is built with the shared pixel kit (materials, top-left light, selective
// outlines, hue-shifted shading, textures) into a small canvas once, then blitted at 2× so one art pixel is two
// play-area pixels: the same grain as the 32×32 birds drawn at 2×. Nothing here is a blurry vector shape.
import { Spr, type Mat } from '../../render/pixelkit';

// ─── materials ───
export const M = {
  wood: { base: '#8A5A2E', light: '#C08A4E', dark: '#4E2E16', tex: 'wood' } as Mat,
  bark: { base: '#6B4426', light: '#9A6A3E', dark: '#3A2212', tex: 'bark' } as Mat,
  twig: { base: '#A0703C', light: '#D4A060', dark: '#5A3A1C', tex: 'wood' } as Mat,
  straw: { base: '#C9A25A', light: '#F0D490', dark: '#7A5A2A', tex: 'wood' } as Mat,
  moss: { base: '#5E8F2A', light: '#9CCB4E', dark: '#2E4A14', tex: 'moss' } as Mat,
  leaf: { base: '#4E8A2E', light: '#8CC85A', dark: '#244A16', tex: 'leaf' } as Mat,
  cream: { base: '#F0E6CC', light: '#FFFFF2', dark: '#B8A47E', tex: 'cloth' } as Mat,
  quill: { base: '#C9B48F', light: '#F2E6C4', dark: '#7A6648', flat: true } as Mat,
  seed: { base: '#D9AE4A', light: '#F2D27A', dark: '#8A5A2A', tex: 'seed' } as Mat,
  berry: { base: '#C42C3C', light: '#FF8A94', dark: '#5A0E1C', tex: 'berry' } as Mat,
  blueberry: { base: '#3D56B4', light: '#A7BDF6', dark: '#1A2258', tex: 'berry' } as Mat,
  worm: { base: '#E2919A', light: '#FFD0D4', dark: '#8A3E4A', tex: 'worm' } as Mat,
  petal: { base: '#FF6FA8', light: '#FFC2DA', dark: '#A0285A' } as Mat,
  petal2: { base: '#B98CFF', light: '#E6D4FF', dark: '#5A3A9A' } as Mat,
  petal3: { base: '#FFB13D', light: '#FFE08A', dark: '#A05A10' } as Mat,
  pollen: { base: '#FFD23F', light: '#FFF4B0', dark: '#B07A10', tex: 'glow', glow: '#FFE08A' } as Mat,
  stone: { base: '#6A6482', light: '#A49EC0', dark: '#322E46', tex: 'stone' } as Mat,
  cliff: { base: '#7A6A5A', light: '#B8A48A', dark: '#3E3228', tex: 'stone' } as Mat,
  brick: { base: '#A0503E', light: '#D88A6A', dark: '#4E201A', tex: 'stone' } as Mat,
  metal: { base: '#7A8496', light: '#D6E0EE', dark: '#3A4050', tex: 'metal', cyl: true } as Mat,
  silver: { base: '#B8C8D6', light: '#FFFFFF', dark: '#5A6A7E', tex: 'metal' } as Mat,
  gold: { base: '#E8B830', light: '#FFF0A0', dark: '#8A5A10', tex: 'metal' } as Mat,
  glowGold: { base: '#FFD23F', light: '#FFF6C0', dark: '#C08A10', tex: 'glow', glow: '#FFE89A' } as Mat,
  glowMint: { base: '#7CF7C0', light: '#E0FFF2', dark: '#2A9A70', tex: 'glow', glow: '#B8FFE0' } as Mat,
  glowSky: { base: '#6FC8FF', light: '#E0F6FF', dark: '#2A6AA0', tex: 'glow', glow: '#B8E8FF' } as Mat,
  glowViolet: { base: '#C9A2FF', light: '#F2E6FF', dark: '#6A3AB0', tex: 'glow', glow: '#E0CCFF' } as Mat,
  gemGold: { base: '#FFC21A', light: '#FFF09A', dark: '#B0600A' } as Mat,
  gemSky: { base: '#3FA0F0', light: '#BFE8FF', dark: '#1A4A8A' } as Mat,
  gemMint: { base: '#3ED8A0', light: '#C8FFE8', dark: '#127A5A' } as Mat,
  gemViolet: { base: '#9A6AF0', light: '#E0CCFF', dark: '#4A2A9A' } as Mat,
  gemRose: { base: '#F05A8A', light: '#FFC2D6', dark: '#8A1A44' } as Mat,
  red: { base: '#D8463A', light: '#FF9A84', dark: '#6A1A14' } as Mat,
  white: { base: '#EEF2F6', light: '#FFFFFF', dark: '#9AA6B4' } as Mat,
  cloth: { base: '#E0483A', light: '#FF9A84', dark: '#6A1A14', tex: 'cloth' } as Mat,
  cloud: { base: '#5A5578', light: '#8E88B0', dark: '#2A2640' } as Mat,
  water: { base: '#2E7AA8', light: '#8FD3F0', dark: '#123A5E', tex: 'water' } as Mat,
  egg: { base: '#E6F0E2', light: '#FFFFFF', dark: '#9AB0A0' } as Mat,
  night: { base: '#2A2448', light: '#4E4680', dark: '#120E22' } as Mat,
  moth: { base: '#D8C8A0', light: '#FFF4D8', dark: '#7A6A48', tex: 'cloth' } as Mat,
  ink: { base: '#141018', flat: true } as Mat,
  paper: { base: '#FBF5E6', light: '#FFFFFF', dark: '#C9BCA0', flat: true } as Mat,
};

const cache = new Map<string, HTMLCanvasElement>();
/** Build (once) and return a sprite canvas. */
export function spr(key: string, w: number, h: number, build: (s: Spr) => void): HTMLCanvasElement {
  const hit = cache.get(key);
  if (hit) return hit;
  const s = new Spr(w, h); build(s);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!, img = g.createImageData(w, h);
  img.data.set(s.render()); g.putImageData(img, 0, 0);
  if (cache.size > 400) cache.clear();
  cache.set(key, c);
  return c;
}
/** Blit a sprite centred on (x, y) at a whole-number scale (default 2: one art pixel = two play pixels). */
export function blit(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, x: number, y: number, scale = 2, opts: { flip?: boolean; rot?: number; alpha?: number; ax?: number; ay?: number } = {}) {
  const w = c.width * scale, h = c.height * scale, ax = opts.ax ?? 0.5, ay = opts.ay ?? 0.5;
  if (!opts.rot && !opts.flip) {
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
    ctx.drawImage(c, Math.round(x - w * ax), Math.round(y - h * ay), w, h);
    if (opts.alpha != null) ctx.globalAlpha = 1;
    return;
  }
  ctx.save(); ctx.translate(Math.round(x), Math.round(y));
  if (opts.rot) ctx.rotate(opts.rot);
  if (opts.flip) ctx.scale(-1, 1);
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  ctx.drawImage(c, Math.round(-w * ax), Math.round(-h * ay), w, h);
  ctx.restore();
}
/** Tile a sprite down a column or across a row (pillars, branches, walls). */
export function tile(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, x: number, y: number, w: number, h: number, scale = 2) {
  const tw = c.width * scale, th = c.height * scale;
  ctx.save(); ctx.beginPath(); ctx.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); ctx.clip();
  for (let yy = y; yy < y + h; yy += th) for (let xx = x; xx < x + w; xx += tw) ctx.drawImage(c, Math.round(xx), Math.round(yy), tw, th);
  ctx.restore();
}
/** A crisp pixel ring (no anti-aliasing): squares on the 2-px grid. */
export function pring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, thick = 2, ry = r) {
  ctx.fillStyle = color;
  const n = Math.max(12, Math.round(Math.PI * 2 * Math.max(r, ry) / 2));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    ctx.fillRect(Math.round((x + Math.cos(a) * r) / 2) * 2 - thick / 2, Math.round((y + Math.sin(a) * ry) / 2) * 2 - thick / 2, thick, thick);
  }
}
/** A crisp pixel line on the 2-px grid. */
export function pline(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, thick = 2) {
  ctx.fillStyle = color;
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2));
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round((x0 + ((x1 - x0) * i) / n) / 2) * 2 - thick / 2, Math.round((y0 + ((y1 - y0) * i) / n) / 2) * 2 - thick / 2, thick, thick);
}
/** A filled pixel disc on the 2-px grid. */
export function pdisc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  for (let yy = -r; yy <= r; yy += 2) { const hw = Math.floor(Math.sqrt(Math.max(0, r * r - yy * yy)) / 2) * 2; ctx.fillRect(Math.round(x / 2) * 2 - hw, Math.round((y + yy) / 2) * 2, hw * 2, 2); }
}
/** A crisp pixel arc between two angles (radians). */
export function parc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a0: number, a1: number, color: string, thick = 2) {
  ctx.fillStyle = color;
  const n = Math.max(4, Math.round(Math.abs(a1 - a0) * r / 2));
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    ctx.fillRect(Math.round((x + Math.cos(a) * r) / 2) * 2 - thick / 2, Math.round((y + Math.sin(a) * r) / 2) * 2 - thick / 2, thick, thick);
  }
}

// ─── the art ───
const S = {
  // Hedgerow
  twig: () => spr('twig', 16, 6, (s) => { s.line(1, 4, 14, 2, M.twig, 2); s.line(9, 2, 12, 0, M.twig); s.px(5, 3, M.bark); }),
  moss: () => spr('moss', 11, 8, (s) => { s.ellipse(5.5, 5, 5.2, 3.2, M.moss); s.ellipse(3.5, 3.5, 2.6, 2.4, M.moss); s.ellipse(7.5, 3, 2.4, 2.2, M.moss); s.dot(4, 3, '#C8F07A'); s.dot(8, 2, '#C8F07A'); }),
  feather: () => spr('feather', 9, 15, (s) => { s.poly([[4, 0], [8, 5], [7, 11], [4, 14], [1, 9], [1, 4]], M.cream); s.line(4, 2, 4, 14, M.quill); s.dot(6, 6, '#E8C8A0'); s.dot(2, 8, '#E8C8A0'); }),
  nestBowl: (w: number) => spr(`nest${w}`, w, 14, (s) => {
    s.ellipse(w / 2, 3, w / 2 - 0.5, 10.5, M.straw);
    for (let x = 2; x < w - 2; x += 3) s.line(x, 3 + (x % 2), x + 4, 8 + (x % 3), M.twig);
    for (let y = 0; y < 3; y++) for (let x = 0; x < w; x++) s.clear(x, y);
  }),
  seed: () => spr('seed', 7, 9, (s) => { s.ellipse(3.5, 4.5, 3, 4.2, M.seed); s.line(3, 1, 4, 7, { base: '#7A4A1E', flat: true }); }),
  flower: (m: Mat = M.petal, k = 'a') => spr(`flower${k}`, 13, 13, (s) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; s.ellipse(6.5 + Math.cos(a) * 3.6, 6.5 + Math.sin(a) * 3.6, 2.6, 2.6, m); } s.ellipse(6.5, 6.5, 2, 2, M.pollen); }),
  worm: () => spr('worm', 14, 7, (s) => { s.line(1, 4, 4, 2, M.worm, 2); s.line(4, 2, 8, 5, M.worm, 2); s.line(8, 5, 12, 2, M.worm, 2); s.dot(12, 2, '#3A1A1E'); }),
  berry: () => spr('berry', 10, 12, (s) => { s.ellipse(3.5, 8, 3, 3, M.berry); s.ellipse(6.5, 8.5, 3, 3, M.berry); s.line(5, 4, 5, 1, M.leaf); s.poly([[5, 2], [9, 0], [8, 3]], M.leaf); }),
  egg: () => spr('egg', 10, 12, (s) => { s.ellipse(5, 6.5, 4.3, 5.3, M.egg); s.dot(3, 4, '#7D9A8A'); s.dot(6, 7, '#7D9A8A'); s.dot(4, 9, '#7D9A8A'); s.dot(7, 4, '#7D9A8A'); }),
  fluff: () => spr('fluff', 9, 6, (s) => { s.ellipse(3, 3.5, 2.6, 2.4, M.cream); s.ellipse(6, 3, 2.8, 2.6, M.cream); }),
  branch: () => spr('branch', 24, 7, (s) => { s.rect(0, 1, 24, 5, M.bark); s.px(7, 0, M.bark); s.px(18, 0, M.bark); s.dot(5, 3, '#2A1608'); s.dot(15, 4, '#2A1608'); }),
  nest: () => spr('eggnest', 26, 10, (s) => { s.ellipse(13, 0, 12.5, 9.5, M.straw); for (let y = 0; y < 1; y++) for (let x = 0; x < 26; x++) s.clear(x, y); s.rect(4, 1, 18, 2, M.cream); for (let x = 3; x < 23; x += 4) s.line(x, 3, x + 3, 7, M.twig); }),
  barkTile: () => spr('barktile', 16, 16, (s) => { s.rect(0, 0, 16, 16, { ...M.bark, flat: true }); for (let y = 0; y < 16; y += 4) s.line(((y * 5) % 11), y, ((y * 5) % 11) + 4, y + 2, M.wood); }),
  drumNote: (m: Mat = M.gemGold, k = 'g') => spr(`note${k}`, 15, 15, (s) => { s.ellipse(7.5, 7.5, 7, 7, m); s.ellipse(7.5, 7.5, 3, 3, M.ink); }),
  drumTarget: () => spr('drumtarget', 21, 21, (s) => { s.ellipse(10.5, 10.5, 10, 10, { base: '#F0E6CC', light: '#FFFFFF', dark: '#8A7A5A', flat: true }); s.ellipse(10.5, 10.5, 8, 8, { ...M.bark, flat: true }); s.ellipse(10.5, 10.5, 5, 5, M.wood); for (let x = 0; x < 21; x++) for (let y = 0; y < 21; y++) { const d = Math.hypot(x + 0.5 - 10.5, y + 0.5 - 10.5); if (d < 3.4) s.clear(x, y); } }),
  // Gale
  stackTile: () => spr('stacktile', 17, 12, (s) => { s.rect(0, 0, 17, 12, M.cliff); s.line(2, 3, 7, 3, { ...M.cliff, flat: true, base: '#5A4C40' }); s.line(9, 8, 14, 8, { ...M.cliff, flat: true, base: '#5A4C40' }); }),
  stackCap: () => spr('stackcap', 21, 6, (s) => { s.poly([[0, 6], [3, 1], [8, 0], [14, 1], [18, 0], [21, 6]], M.cliff); s.rect(3, 1, 4, 2, M.moss); s.rect(13, 1, 4, 2, M.moss); }),
  brickTile: () => spr('bricktile', 23, 8, (s) => { s.rect(0, 0, 23, 8, M.brick); for (let x = 0; x < 23; x += 6) s.line(x, 0, x, 3, { base: '#3A1810', flat: true }); for (let x = 3; x < 23; x += 6) s.line(x, 4, x, 7, { base: '#3A1810', flat: true }); s.line(0, 4, 22, 4, { base: '#3A1810', flat: true }); }),
  chimneyCap: () => spr('chimcap', 25, 5, (s) => { s.rect(0, 0, 25, 5, M.stone); }),
  buoy: () => spr('buoy', 13, 15, (s) => { s.ellipse(6.5, 8, 6, 6.5, M.red); s.rect(1, 7, 11, 3, M.white); s.poly([[6.5, 0], [9, 3], [4, 3]], M.metal); }),
  kite: () => spr('kite', 13, 22, (s) => { s.poly([[6.5, 0], [12.5, 7], [6.5, 14], [0.5, 7]], M.cloth); s.line(6, 1, 6, 13, M.paper); s.line(1, 7, 12, 7, M.paper); s.line(6, 14, 7, 21, M.ink); s.rect(4, 17, 3, 2, M.glowGold); }),
  feather2: () => spr('goldfeather', 9, 13, (s) => { s.poly([[4, 0], [8, 4], [7, 9], [4, 12], [1, 8], [1, 3]], M.gemGold); s.line(4, 2, 4, 12, M.gold); s.dot(3, 3, '#FFFFFF'); }),
  thermalRing: () => spr('thermring', 20, 20, (s) => { s.ellipse(10, 10, 9.5, 9.5, M.gemSky); s.ellipse(10, 10, 6, 6, M.ink); for (let x = 0; x < 20; x++) for (let y = 0; y < 20; y++) if (Math.hypot(x + 0.5 - 10, y + 0.5 - 10) < 6.4) s.clear(x, y); }),
  gatePost: () => spr('gatepost', 5, 16, (s) => { s.rect(1, 0, 3, 16, M.white); s.rect(0, 0, 5, 3, M.glowGold); s.rect(0, 13, 5, 3, M.glowGold); }),
  mailbox: (c: string, k: string) => spr(`mail${k}`, 17, 21, (s) => { const m: Mat = { base: c, tex: 'metal' }; s.rect(1, 2, 15, 12, m); s.ellipse(8.5, 3, 7.5, 3, m); s.rect(4, 7, 9, 2, M.ink); s.rect(7, 14, 3, 7, M.wood); s.rect(14, 3, 2, 6, M.glowGold); }),
  stamp: () => spr('stamp', 9, 10, (s) => { s.rect(0, 0, 9, 10, M.paper); for (let i = 0; i < 9; i += 2) { s.clear(i, 0); s.clear(i, 9); } s.rect(2, 2, 5, 6, M.cloth); }),
  storm: () => spr('storm', 34, 20, (s) => { s.ellipse(9, 12, 8, 6, M.cloud); s.ellipse(17, 8, 10, 7.5, M.cloud); s.ellipse(26, 12, 7.5, 6, M.cloud); s.poly([[17, 9], [13, 15], [16, 15], [14, 20], [21, 12], [17, 12]], M.gemGold); }),
  windSeed: () => spr('windseed', 9, 9, (s) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.line(4, 4, 4 + Math.round(Math.cos(a) * 4), 4 + Math.round(Math.sin(a) * 4), M.cream); } s.px(4, 4, M.seed); }),
  // ── v1.66 Waterside Cup ──
  fishK: (k: 'minnow' | 'perch' | 'trout' | 'golden') => spr(`fishk-${k}`, k === 'trout' ? 22 : k === 'minnow' ? 12 : 17, k === 'trout' ? 10 : k === 'minnow' ? 6 : 9, (s) => {
    const W2 = k === 'trout' ? 22 : k === 'minnow' ? 12 : 17, H2 = k === 'trout' ? 10 : k === 'minnow' ? 6 : 9, cy = H2 / 2;
    const body: Mat = k === 'golden' ? M.gemGold : k === 'perch' ? { base: '#9AB43A', light: '#E2EE8A', dark: '#4E6A18' } : k === 'trout' ? { base: '#9A8A6A', light: '#F0C8B0', dark: '#4E4030' } : M.silver;
    s.ellipse(W2 * 0.42, cy, W2 * 0.4, H2 * 0.42, body);
    s.poly([[W2 * 0.74, cy], [W2 - 0.5, 0.5], [W2 - 0.5, H2 - 0.5]], body);
    if (k === 'perch') for (const x of [0.3, 0.45, 0.6]) s.line(Math.round(W2 * x), 1, Math.round(W2 * x), H2 - 2, { base: '#3A5010', flat: true });
    if (k === 'trout') { s.line(3, Math.round(cy), 14, Math.round(cy), { base: '#E07A8A', flat: true }); for (const [x, y] of [[5, 3], [9, 2], [12, 4], [7, 6]]) s.px(x, y, { base: '#3A2A1A', flat: true }); }
    if (k === 'golden') { s.px(4, 2, { base: '#FFFFFF', flat: true }); s.px(5, 2, { base: '#FFFFFF', flat: true }); }
    s.dot(Math.round(W2 * 0.16), Math.round(cy) - 1, '#141018');
  }),
  iceCrack: () => spr('icecrack', 28, 12, (s) => {
    s.ellipse(14, 6, 13.5, 5.5, { base: '#2A5A8A', light: '#5A9AD0', dark: '#0E2A48' });
    const dk: Mat = { base: '#0A1A30', flat: true };
    s.line(2, 6, 9, 4, dk); s.line(9, 4, 14, 8, dk); s.line(14, 8, 20, 3, dk); s.line(20, 3, 26, 6, dk); s.line(11, 6, 12, 10, dk);
    s.line(3, 5, 8, 3, { base: '#CFEFFF', flat: true });
  }),
  drift: () => spr('drift', 28, 14, (s) => {
    s.ellipse(14, 10, 13.5, 6, { base: '#E8F4FF', light: '#FFFFFF', dark: '#8AB0D0' });
    s.ellipse(9, 7, 6.5, 5, { base: '#F4FAFF', light: '#FFFFFF', dark: '#A0C4E0' });
    s.ellipse(18, 6, 6, 5, { base: '#F4FAFF', light: '#FFFFFF', dark: '#A0C4E0' });
  }),
  featherC: (c: number) => spr(`featherc${c}`, 12, 18, (s) => {
    const MATS: Mat[] = [
      { base: '#E0483A', light: '#FF9A8A', dark: '#8A1E14' }, { base: '#3A8FE0', light: '#9AD4FF', dark: '#14407A' },
      { base: '#F2C21A', light: '#FFF09A', dark: '#9A6A0A' }, { base: '#3EB85A', light: '#A8F0A0', dark: '#146A2A' },
      { base: '#A060E0', light: '#E0B0FF', dark: '#4E1E8A' },
    ];
    s.poly([[6, 0], [11, 6], [10, 13], [6, 17], [1, 12], [1, 5]], MATS[c % 5]);
    s.line(6, 2, 6, 17, M.quill);
    // a different mark per colour, so colour-blind players can tell them apart too
    const mk: Mat = { base: '#FFFFFF', flat: true };
    if (c === 0) { s.px(4, 7, mk); s.px(8, 7, mk); } else if (c === 1) { s.line(3, 10, 5, 8, mk); s.line(7, 8, 9, 10, mk); }
    else if (c === 2) s.px(8, 5, mk); else if (c === 3) { s.px(3, 11, mk); s.px(4, 12, mk); s.px(8, 11, mk); s.px(9, 12, mk); } else { s.px(4, 6, mk); s.px(8, 9, mk); s.px(4, 12, mk); }
  }),
  fish: () => spr('fish', 16, 8, (s) => { s.ellipse(7, 4, 6.5, 3.2, M.silver); s.poly([[12, 4], [15.5, 0.5], [15.5, 7.5]], M.silver); s.dot(3, 3, '#141018'); s.line(4, 5, 9, 5, { base: '#8FB0C8', flat: true }); }),
  marker: () => spr('altmark', 12, 16, (s) => { s.rect(5, 4, 2, 12, M.wood); s.poly([[6, 0], [12, 3], [6, 6]], M.cloth); }),
  // Chorus
  pip: (m: Mat, k: string) => spr(`pip${k}`, 17, 17, (s) => { s.ellipse(8.5, 8.5, 8, 8, m); s.ellipse(6, 6, 2, 2, M.white); }),
  arrow: (k: 'up' | 'down' | 'left' | 'right', m: Mat = M.gemGold) => spr(`arrow${k}${m.base}`, 15, 15, (s) => {
    const pts: [number, number][] = [[7.5, 1], [14, 8], [10, 8], [10, 14], [5, 14], [5, 8], [1, 8]];
    const rot = (p: [number, number]): [number, number] => k === 'up' ? p : k === 'down' ? [p[0], 15 - p[1]] : k === 'left' ? [p[1], p[0]] : [15 - p[1], p[0]];
    s.poly(pts.map(rot), m);
  }),
  stage: () => spr('stage', 60, 10, (s) => { s.ellipse(30, 5, 29.5, 4.5, M.moss); s.dot(10, 4, '#C8F07A'); s.dot(40, 5, '#C8F07A'); s.dot(25, 3, '#C8F07A'); }),
  starling: (f: 0 | 1) => spr(`starling${f}`, 9, 6, (s) => {
    const body: any = { base: '#2A2440', light: '#5A4E8A', dark: '#0E0A1A' };
    s.ellipse(4.5, 3.5, 2.6, 1.6, body); s.px(7, 3, body); s.px(8, 3, { base: '#E8B830', flat: true });
    if (f === 0) { s.line(2, 2, 0, 0, body); s.line(5, 2, 6, 0, body); } else { s.line(2, 4, 0, 5, body); s.line(5, 4, 6, 5, body); }
  }),
  glyph: (k: number) => spr(`glyph${k}`, 7, 7, (s) => {
    const m: any = { base: '#FFFFFF', flat: true };
    if (k === 0) s.ellipse(3.5, 3.5, 3.2, 3.2, m); else if (k === 1) s.rect(0, 0, 7, 7, m);
    else if (k === 2) s.poly([[3.5, 0], [7, 7], [0, 7]], m); else s.poly([[3.5, 0], [7, 3.5], [3.5, 7], [0, 3.5]], m);
  }),
  // Moon
  card: (k = 'back') => spr(`card${k}`, 22, 28, (s) => { s.rect(0, 0, 22, 28, M.night); s.rect(2, 2, 18, 24, { base: '#3A3266', light: '#5A4E99', dark: '#1E1838' }); s.ellipse(11, 14, 5, 5, M.gemViolet); s.ellipse(11, 14, 2.5, 2.5, M.night); }),
  cardFront: () => spr('cardfront', 22, 28, (s) => { s.rect(0, 0, 22, 28, M.paper); }),
  rustle: () => spr('rustle', 14, 10, (s) => { s.ellipse(4, 6, 3.6, 3, M.leaf); s.ellipse(10, 6, 3.6, 3, M.leaf); s.ellipse(7, 3.5, 3.6, 3, M.leaf); }),
  vole: () => spr('vole', 14, 9, (s) => { s.ellipse(7, 5.5, 5.5, 3.5, { base: '#8A6A4E', light: '#C8A07A', dark: '#3E2A1A', tex: 'cloth' }); s.ellipse(11.5, 4.5, 2.4, 2.2, { base: '#8A6A4E', light: '#C8A07A', dark: '#3E2A1A' }); s.dot(12, 4, '#141018'); s.line(1, 6, 0, 8, { base: '#D8A0A0', flat: true }); s.px(10, 2, { base: '#D8A0A0', flat: true }); }),
  // v1.60 Flycatcher bugs: two wing frames each, facing right; drawn at 3x so they read at a glance
  bugFly: (f: 0 | 1) => spr(`bugfly${f}`, 11, 9, (s) => {
    const wing: Mat = { base: '#CFE6F2', light: '#FFFFFF', dark: '#7FA6BC', flat: true };
    if (f) { s.ellipse(4, 2.2, 2.6, 1.8, wing); s.ellipse(6.5, 2, 2.2, 1.6, wing); } else { s.ellipse(3.5, 4, 3, 1.4, wing); s.ellipse(6.5, 3.6, 2.6, 1.3, wing); }
    s.ellipse(5, 6, 3.6, 2.4, { base: '#3A4152', light: '#7A88A6', dark: '#141822', tex: 'metal' }); s.ellipse(8.6, 5.6, 1.8, 1.8, { base: '#2A2E3A', light: '#5A6276', dark: '#101218' });
    s.dot(9, 5, '#E0483A'); s.line(3, 8, 2, 9, { base: '#141822', flat: true }); s.line(6, 8, 7, 9, { base: '#141822', flat: true }); }),
  bugBeetle: (f: 0 | 1) => spr(`bugbeetle${f}`, 11, 10, (s) => {
    const leg: Mat = { base: '#1E2A14', flat: true };
    for (const x of [2, 5, 8]) { s.line(x, 7, x - 1 + f, 9, leg); s.line(x, 3, x - 1 + f, 1, leg); }
    s.ellipse(4.6, 5, 4, 3.4, M.gemMint); s.line(1.5, 5, 8, 5, { base: '#127A5A', flat: true });
    s.ellipse(9, 5, 1.8, 1.8, { base: '#1E3A2A', light: '#3E6A4E', dark: '#0A1A10' }); s.dot(3, 3, '#C8FFE8'); }),
  bugMoth: (f: 0 | 1) => spr(`bugmoth${f}`, 13, 11, (s) => {
    if (f) { s.poly([[6, 5], [1, 0], [0, 8]], M.moth); s.poly([[7, 5], [12, 0], [13, 8]], M.moth); }
    else { s.poly([[6, 5], [2, 2], [2, 10]], M.moth); s.poly([[7, 5], [11, 2], [11, 10]], M.moth); }
    s.rect(6, 3, 1, 7, M.wood); s.dot(3, 4, '#7A6A48'); s.dot(10, 4, '#7A6A48'); s.line(6, 3, 5, 0, { base: '#7A6A48', flat: true }); s.line(7, 3, 8, 0, { base: '#7A6A48', flat: true }); }),
  bugDragonfly: (f: 0 | 1) => spr(`bugdragon${f}`, 19, 11, (s) => {
    const wing: Mat = { base: '#E6F6FF', light: '#FFFFFF', dark: '#9AC8E0', flat: true };
    if (f) { s.ellipse(8, 2, 4.2, 1.3, wing); s.ellipse(11.5, 2, 3.6, 1.2, wing); } else { s.ellipse(8, 8, 4.2, 1.3, wing); s.ellipse(11.5, 8, 3.6, 1.2, wing); s.ellipse(8, 2.6, 3.4, 1, wing); }
    s.line(0, 5, 12, 5, M.gemGold, 2); s.ellipse(14, 5, 2.4, 2.2, M.gemGold); s.ellipse(16.6, 5, 1.8, 1.8, { base: '#2A6AA0', light: '#BFE8FF', dark: '#123A5E' });
    for (const x of [2, 5, 8]) s.px(x, 5, { base: '#B0600A', flat: true }); s.dot(17, 4, '#FFFFFF'); }),
  bugBee: (f: 0 | 1) => spr(`bugbee${f}`, 13, 11, (s) => {
    const wing: Mat = { base: '#E8F4FF', light: '#FFFFFF', dark: '#9AB4CC', flat: true };
    if (f) { s.ellipse(5, 2, 2.4, 2, wing); s.ellipse(7.6, 1.8, 2, 1.8, wing); } else { s.ellipse(5, 3.4, 2.8, 1.3, wing); s.ellipse(8, 3.2, 2.4, 1.2, wing); }
    s.ellipse(6, 6.6, 4.8, 3.4, { base: '#FFC21A', light: '#FFF09A', dark: '#B0700A' });
    const blk: Mat = { base: '#17110A', flat: true };
    for (const x of [3, 6]) s.rect(x, 3, 2, 8, blk);
    for (let y = 0; y < 11; y++) for (let x = 0; x < 13; x++) if (Math.hypot((x + 0.5 - 6) / 4.8, (y + 0.5 - 6.6) / 3.4) > 1 && y > 3) s.clear(x, y);
    s.ellipse(11, 6.4, 1.9, 1.9, blk); s.px(0, 7, blk); s.dot(11, 6, '#FFFFFF'); }),
  mothS: () => spr('moth', 13, 9, (s) => { s.poly([[6, 4], [0, 0], [1, 7]], M.moth); s.poly([[7, 4], [13, 0], [12, 7]], M.moth); s.rect(6, 2, 1, 6, M.wood); s.dot(3, 3, '#7A6A48'); s.dot(10, 3, '#7A6A48'); }),
  rockTile: () => spr('rocktile', 16, 16, (s) => { s.rect(0, 0, 16, 16, { base: '#3A3458', light: '#6E64A0', dark: '#1A1630', tex: 'stone' }); s.ellipse(5, 6, 2, 1.6, M.gemViolet); }),
  crystal: () => spr('crystal', 9, 14, (s) => { s.poly([[4.5, 0], [8.5, 5], [7, 14], [2, 14], [0.5, 5]], M.gemViolet); s.line(4, 2, 3, 12, { base: '#E0CCFF', flat: true }); }),
  // Crown
  bloom: (m: Mat, k: string) => spr(`bloom${k}`, 19, 19, (s) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; s.ellipse(9.5 + Math.cos(a) * 5, 9.5 + Math.sin(a) * 5, 3.6, 3.6, m); } s.ellipse(9.5, 9.5, 3.4, 3.4, M.pollen); }),
  stem: () => spr('stem', 5, 30, (s) => { s.rect(2, 0, 2, 30, M.leaf); s.ellipse(1.5, 15, 1.5, 3, M.leaf); }),
  tailFeather: () => spr('tailfeather', 7, 11, (s) => { s.poly([[3, 0], [6, 4], [5, 9], [3, 10], [1, 9], [0, 4]], M.gemGold); s.line(3, 2, 3, 10, M.gold); }),
  shield: () => spr('guard', 22, 22, (s) => { s.ellipse(11, 11, 10.5, 10.5, M.gemSky); for (let x = 0; x < 22; x++) for (let y = 0; y < 22; y++) if (Math.hypot(x + 0.5 - 11, y + 0.5 - 11) < 8.4) s.clear(x, y); }),
  baton: () => spr('baton', 9, 13, (s) => { s.poly([[4, 0], [8, 4], [7, 9], [4, 12], [1, 9], [0, 4]], M.gemMint); s.line(4, 2, 4, 12, M.white); }),
  perch: () => spr('perch', 30, 8, (s) => { s.rect(0, 2, 30, 4, M.wood); s.rect(3, 6, 3, 2, M.wood); s.rect(24, 6, 3, 2, M.wood); }),
  trophy: (m: Mat = M.gold, k = 'g') => spr(`trophy${k}`, 24, 28, (s) => {
    s.ellipse(4, 7, 3.5, 4.5, m); s.ellipse(20, 7, 3.5, 4.5, m);
    for (let x = 0; x < 24; x++) for (let y = 0; y < 28; y++) if (s.has(x, y) && Math.hypot(x + 0.5 - (x < 12 ? 4 : 20), y + 0.5 - 7) < 2.2) s.clear(x, y);
    s.rect(5, 1, 14, 6, m); s.ellipse(12, 7, 7, 8, m); for (let x = 0; x < 24; x++) for (let y = 0; y < 2; y++) if (x < 5 || x > 18) s.clear(x, y);
    s.rect(10, 15, 4, 5, m); s.rect(6, 20, 12, 3, m); s.rect(5, 23, 14, 5, M.wood); s.dot(9, 4, '#FFFFFF'); s.dot(9, 5, '#FFFFFF');
  }),
  crown: () => spr('crown', 24, 16, (s) => { s.poly([[1, 15], [1, 4], [6, 9], [12, 1], [18, 9], [23, 4], [23, 15]], M.gold); s.ellipse(12, 11, 2.2, 2.2, M.berry); s.ellipse(6, 12, 1.6, 1.6, M.blueberry); s.ellipse(18, 12, 1.6, 1.6, M.blueberry); }),
  star: (m: Mat = M.gemGold, k = 'g', n = 9) => spr(`star${k}${n}`, n, n, (s) => { const c = (n - 1) / 2; s.poly([[c + 0.5, 0], [c + 1.6, c - 0.6], [n, c + 0.5], [c + 1.6, c + 1.6], [c + 0.5, n], [c - 0.6, c + 1.6], [0, c + 0.5], [c - 0.6, c - 0.6]], m); }),
  sunseed: () => spr('sunseed', 12, 15, (s) => { s.ellipse(6, 7.5, 5.5, 7, M.gemGold); s.line(6, 2, 6, 13, M.seed); s.dot(4, 4, '#FFFFFF'); }),
};
export const ART = S;
