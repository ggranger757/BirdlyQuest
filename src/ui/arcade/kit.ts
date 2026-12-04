// Shared drawing kit for the Flight Circuit events: turns generic juice events into sound, haptics, particles and
// floating labels; draws backgrounds and pixel text. One kit per run.
import type { GFx } from '../../core/arcade/types';
import { arcadeSfx, haptic } from '../../app/audio';
import { speciesById } from '../../data/provider';
import { drawParallax, type SceneArt } from './parallax';
import { makeAtlas, Particles, px, star4, type Atlas } from './render';

export const C = { ink: '#0d0a16', gold: '#ffd23f', mint: '#7cf7c0', violet: '#b9a8ff', red: '#e0483a', sky: '#4fa7e3', cream: '#fbf5e6', leaf: '#8db80f', twig: '#a8743a', white: '#ffffff', dim: '#8a7fa8' };
export const W = 360, H = 480;

export interface DrawEnv {
  bird: Atlas; team: Atlas[]; scene: SceneArt; reduced: boolean; atlas: (speciesId: string, parts?: number[], silhouette?: boolean) => Atlas | null;
  squad?: Atlas[];                         // relay: up to four of your birds, one per leg
  sceneFor: (gameId: string) => SceneArt; // relay legs use their own event's scene
  assist?: boolean;                        // v1.59: Assist-only cues (e.g. which tray piece fits)
}
export const atlasFor = (speciesId: string, parts?: number[], silhouette = false): Atlas | null => { const sp = speciesById(speciesId); return sp ? makeAtlas(sp, parts, silhouette) : null; };

interface Label { text: string; x: number; y: number; life: number; color: string }

export class Kit {
  parts = new Particles();
  labels: Label[] = [];
  shake = 0; flash = 0; ms = 0;
  constructor(public reduced: boolean) {}

  fx(list: GFx[]) {
    for (const f of list) {
      switch (f.k) {
        case 'perfect': arcadeSfx.perfect(f.combo ?? 0); haptic(12); this.parts.burst(f.x, f.y, 12, C.gold, 100, 1, 0.5); this.label(f.text ?? 'PERFECT', f.x, f.y - 20, C.gold); break;
        case 'good': arcadeSfx.good(); haptic(6); this.parts.burst(f.x, f.y, 6, C.mint, 70, 0, 0.4); this.label(f.text ?? 'GOOD', f.x, f.y - 20, C.mint); break;
        case 'miss': arcadeSfx.miss(); haptic(18); this.parts.burst(f.x, f.y, 8, C.dim, 60, 0, 0.5); this.label(f.text ?? 'MISS', f.x, f.y - 20, '#d9d2ee'); break;
        case 'pick': arcadeSfx.feather(); this.parts.burst(f.x, f.y, 6, C.gold, 70, 1, 0.4); if (f.text) this.label(f.text, f.x, f.y - 16, C.gold); break;
        case 'bump': arcadeSfx.bump(); haptic(30); if (!this.reduced) this.shake = 0.18; else this.flash = 0.25; this.parts.burst(f.x, f.y, 10, C.white, 90, 0, 0.5); if (f.text) this.label(f.text, f.x, f.y - 18, '#d9d2ee'); break;
        case 'token': arcadeSfx.token(); haptic(12); this.parts.burst(f.x, f.y, 12, '#b8f5ff', 100, 1, 0.6); this.label(f.text ?? 'SECOND WIND', f.x, f.y + 22, '#b8f5ff'); break;
        case 'moment': arcadeSfx.moment(); haptic([20, 40, 20]); this.parts.burst(f.x, f.y, 24, C.gold, 140, 1, 0.8); if (f.text) this.label(f.text, f.x, f.y - 24, C.gold, 1.4); break;
        case 'big': arcadeSfx.stamp(); haptic(30); this.parts.burst(f.x, f.y, 20, C.gold, 130, 1, 0.7); if (f.text) this.label(f.text, f.x, f.y - 24, C.gold, 1.2); break;
        case 'stray': arcadeSfx.stray(); break;
        case 'tick': arcadeSfx.tick(); break;
        case 'flap': arcadeSfx.flap(); break;
        case 'boost': arcadeSfx.boost(); haptic(20); this.parts.burst(f.x, f.y, 12, C.white, 130, 0, 0.4); break;
      }
    }
    list.length = 0;
  }
  label(text: string, x: number, y: number, color: string, life = 0.7) { this.labels.push({ text, x, y, life, color }); }

  begin(ctx: CanvasRenderingContext2D, dt: number) {
    this.ms += dt * 1000;
    ctx.font = '10px Silkscreen, monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.save();
    if (this.shake > 0) { this.shake -= dt; ctx.translate(Math.round((Math.random() - 0.5) * 6), Math.round((Math.random() - 0.5) * 6)); }
  }
  end(ctx: CanvasRenderingContext2D, dt: number) {
    this.parts.step(dt); this.parts.draw(ctx);
    for (let i = this.labels.length - 1; i >= 0; i--) {
      const l = this.labels[i]; l.life -= dt; l.y -= dt * 20;
      if (l.life <= 0) { this.labels.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, l.life * 2);
      text(ctx, l.text, l.x, l.y, l.color);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (this.flash > 0) { this.flash -= dt; ctx.globalAlpha = Math.max(0, this.flash) * 0.6; ctx.strokeStyle = C.red; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6); ctx.globalAlpha = 1; ctx.lineWidth = 1; }
  }
  bg(ctx: CanvasRenderingContext2D, art: SceneArt, camX: number, dim = 0.3) {
    drawParallax(ctx, art, camX, W, H, { reduced: this.reduced });
    if (dim > 0) { ctx.globalAlpha = dim; px(ctx, 0, 0, W, H, C.ink); ctx.globalAlpha = 1; }
  }
}

/** Pixel text with a 1 px drop shadow, so it reads over any scene. */
export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, color: string = C.white, size = 10, align: CanvasTextAlign = 'center') {
  if (size !== 10) ctx.font = `${size}px Silkscreen, monospace`;
  ctx.textAlign = align;
  ctx.fillStyle = C.ink; ctx.fillText(s, Math.round(x) + 1, Math.round(y) + 1);
  ctx.fillStyle = color; ctx.fillText(s, Math.round(x), Math.round(y));
  if (size !== 10) ctx.font = '10px Silkscreen, monospace';
  ctx.textAlign = 'center';
}
/** A solid panel with the 2 px black border. */
export function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, alpha = 1) {
  ctx.globalAlpha = alpha; px(ctx, x - 2, y - 2, w + 4, h + 4, C.ink); px(ctx, x, y, w, h, fill); ctx.globalAlpha = 1;
}
export function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill?: string, stroke?: string, lw = 2) {
  ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), Math.max(0, r), 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); ctx.lineWidth = 1; }
}
export { px, star4 };
