// Windward Dash renderer: parallax coast, pixel obstacles with a hard outline, pickups that read by shape
// (feather = gold four-point star, ring = hollow circle, wind gate = two posts), rival birds as feathered ghosts.
import type { RaceState, Fx } from '../../core/arcade/engines/runner';
import { BIRD_X, BOTTOM, TOP, VIEW, laneAt, LETTER_COLORS, LETTER_NAMES } from '../../core/arcade/engines/runner';
import { arcadeSfx, haptic } from '../../app/audio';
import { drawParallax, type SceneArt } from './parallax';
import { drawBird, flyFrame, Particles, px, type Atlas } from './render';
import { ART, blit, pring, tile } from './sprites';

export interface DashEnv { bird: Atlas; rivals: Atlas[]; gull: Atlas | null; scene: SceneArt; reduced: boolean; accent: string }

const INK = '#141018', STONE = '#4a4560', STONE_HI = '#8d86a8', DANGER = '#e0483a', GOLD = '#ffd23f', SKY = '#4fa7e3';

export function makeDashDrawer(env: DashEnv) {
  const parts = new Particles();
  let shake = 0, flash = 0, ms = 0;

  function onFx(f: Fx, st: RaceState) {
    const sx = f.x - st.x + BIRD_X, sy = f.y;
    switch (f.k) {
      case 'feather': arcadeSfx.feather(); parts.burst(sx, sy, 6, GOLD, 70, 1, 0.4); break;
      case 'ring': arcadeSfx.ring(); haptic(10); parts.burst(sx, sy, 12, SKY, 110, 0, 0.5); break;
      case 'gate': arcadeSfx.perfect(0); haptic(12); parts.burst(sx, sy, 16, GOLD, 120, 1, 0.5); break;
      case 'gate-edge': arcadeSfx.good(); parts.burst(sx, sy, 6, '#ffffff', 80, 0, 0.4); break;
      case 'near': arcadeSfx.near(); parts.burst(sx + 8, sy, 5, GOLD, 60, 0, 0.3); break;
      case 'bump': arcadeSfx.bump(); haptic(30); shake = env.reduced ? 0 : 0.18; flash = env.reduced ? 0.25 : 0; parts.burst(sx, sy, 10, '#ffffff', 90, 0, 0.5); break;
      case 'token': arcadeSfx.token(); haptic(12); parts.burst(sx, sy, 14, '#b8f5ff', 100, 1, 0.6); break;
      case 'bounce': arcadeSfx.stray(); break;
      case 'boost': arcadeSfx.boost(); haptic(20); shake = env.reduced ? 0 : 0.12; parts.burst(sx, sy, 14, '#ffffff', 140, 0, 0.4); break;
      case 'charge': arcadeSfx.tick(); break;
      case 'flap': arcadeSfx.flap(); break;
      case 'finish': arcadeSfx.stamp(); haptic(40); parts.burst(sx, sy, 24, GOLD, 140, 1, 0.8); break;
    }
  }

  function obstacle(ctx: CanvasRenderingContext2D, st: RaceState, o: RaceState['obstacles'][number]) {
    const x = Math.round((o.x - st.x + BIRD_X) / 2) * 2;
    if (x > VIEW.w + 10 || x + o.w < -10) return;
    const y = Math.round((o.kind === 'kite' ? o.y + Math.sin(st.t * 2.2 + (o.phase ?? 0)) * (o.amp ?? 0) : o.y) / 2) * 2;
    if (o.kind === 'stack' || o.kind === 'cliff') {
      tile(ctx, ART.stackTile(), x, y, o.w, o.h);
      px(ctx, x - 2, y, 2, o.h, INK); px(ctx, x + o.w, y, 2, o.h, INK);
      blit(ctx, ART.stackCap(), x + o.w / 2, o.kind === 'cliff' ? y + o.h : y, 2, { ay: o.kind === 'cliff' ? 0.2 : 0.8, flip: o.kind === 'cliff' });
    } else if (o.kind === 'chimney') {
      tile(ctx, ART.brickTile(), x, y, o.w, o.h);
      px(ctx, x - 2, y, 2, o.h, INK); px(ctx, x + o.w, y, 2, o.h, INK);
      blit(ctx, ART.chimneyCap(), x + o.w / 2, y, 2, { ay: 0.6 });
    } else if (o.kind === 'buoy') blit(ctx, ART.buoy(), x + o.w / 2, y + o.h / 2, 2);
    else if (o.kind === 'kite') blit(ctx, ART.kite(), x + o.w / 2, y + o.h / 2, 2, { ay: 0.32 });
    else if (o.kind === 'wire') {
      px(ctx, x - 4, y - 12, 4, 28, INK); px(ctx, x + o.w, y - 12, 4, 28, INK);
      px(ctx, x - 2, y - 10, 2, 24, '#5c5470'); px(ctx, x + o.w + 2, y - 10, 2, 24, '#5c5470');
      px(ctx, x, y, o.w, 4, INK); px(ctx, x, y, o.w, 2, '#4a4458');
    } else if (o.kind === 'gull' && env.gull) drawBird(ctx, env.gull, flyFrame(ms * 1.3), x + 13, y + 7, 1, true);
  }

  function pickup(ctx: CanvasRenderingContext2D, st: RaceState, p: RaceState['pickups'][number]) {
    if (p.taken) return;
    const x = Math.round((p.x - st.x + BIRD_X) / 2) * 2;
    if (x > VIEW.w + 30 || x < -30) return;
    const bob = Math.round(Math.sin(st.t * 4 + p.x) * 1) * 2;
    if (p.kind === 'mail') {
      const mine = p.color === st.letter && st.letter < 3;
      blit(ctx, ART.mailbox(p.color != null ? LETTER_COLORS[p.color] : '#8A83B8', String(p.color ?? 'x')), x, p.y + 4, 2);
      if (p.color != null) { ctx.font = '10px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.fillText(LETTER_NAMES[p.color][0], x + 1, p.y - 2); ctx.fillStyle = '#fff'; ctx.fillText(LETTER_NAMES[p.color][0], x, p.y - 3); }
      if (mine) pring(ctx, x, p.y, 26, GOLD, 2);
    } else if (p.kind === 'feather' && st.courier) blit(ctx, ART.stamp(), x, p.y + bob, 2);
    else if (p.kind === 'feather') blit(ctx, ART.feather2(), x, p.y + bob, 2);
    else if (p.kind === 'ring') blit(ctx, ART.thermalRing(), x, p.y, 2);
    else {
      blit(ctx, ART.gatePost(), x, p.y - 38, 2); blit(ctx, ART.gatePost(), x, p.y + 38, 2);
      if (Math.floor(st.t * 8) % 2) for (let k = -14; k <= 14; k += 4) px(ctx, x - 2, p.y + k, 4, 2, GOLD);
    }
  }

  return {
    onFx,
    draw(ctx: CanvasRenderingContext2D, st: RaceState, dt: number) {
      ms += dt * 1000;
      for (const f of st.fx) onFx(f, st);
      st.fx.length = 0;
      ctx.save();
      if (shake > 0) { shake -= dt; ctx.translate(Math.round((Math.random() - 0.5) * 6), Math.round((Math.random() - 0.5) * 6)); }
      drawParallax(ctx, env.scene, st.x, VIEW.w, VIEW.h, { reduced: env.reduced, haze: env.accent });
      // playfield edges: a soft band, never a wall you die on
      ctx.globalAlpha = 0.18; px(ctx, 0, 0, VIEW.w, TOP, INK); px(ctx, 0, BOTTOM, VIEW.w, VIEW.h - BOTTOM, INK); ctx.globalAlpha = 1;
      // finish line
      const fx = st.length - st.x + BIRD_X;
      if (fx < VIEW.w + 20) for (let y = 0; y < VIEW.h; y += 12) { px(ctx, fx, y, 6, 6, (y / 12) % 2 ? '#fff' : INK); px(ctx, fx + 6, y + 6, 6, 6, (y / 12) % 2 ? '#fff' : INK); }
      for (const p of st.pickups) pickup(ctx, st, p);
      for (const o of st.obstacles) obstacle(ctx, st, o);
      // rivals: feathered ghosts on the lane, they never collide
      st.racers.forEach((q, i) => {
        const x = q.x - st.x + BIRD_X;
        if (x < -40 || x > VIEW.w + 40) return;
        const y = laneAt(st.lane, q.x) + q.off + Math.sin(st.t * 2 + i) * 6;
        if (env.rivals[i]) drawBird(ctx, env.rivals[i], flyFrame(ms + i * 90), x, y, 2, false, 0, 0.55);
      });
      // boost speed lines
      if (st.boostT > 0 || st.burstT > 0) for (let k = 0; k < 6; k++) { const y = ((k * 83 + ms * 0.3) % (BOTTOM - TOP)) + TOP; px(ctx, (VIEW.w - ((ms * 0.9 + k * 70) % (VIEW.w + 60))), y, 22, 2, '#ffffff'); }
      // the post: rain from halfway, and the letter you carry
      if (st.courier && st.x > st.length * 0.5) {
        ctx.globalAlpha = 0.18; px(ctx, 0, 0, VIEW.w, VIEW.h, '#0a1020'); ctx.globalAlpha = 0.6;
        for (let k = 0; k < 30; k++) { const rx = Math.round(((k * 97 + ms * 0.4) % VIEW.w) / 2) * 2, ry = Math.round(((k * 61 + ms * 0.7) % VIEW.h) / 2) * 2; px(ctx, rx, ry, 2, 8, '#a8c8ff'); }
        ctx.globalAlpha = 1;
      }
      // you
      const blink = st.safeT > 0 && Math.floor(ms / 80) % 2 === 0;
      const tumble = st.tumbleT > 0 ? Math.sin(ms / 30) * 30 : 0;
      drawBird(ctx, env.bird, flyFrame(ms, st.boostT > 0 ? 40 : st.courier ? 80 : 62), BIRD_X, st.y, 2, false, st.tilt + tumble, blink ? 0.45 : 1, st.boostT > 0 ? 1.12 : 1);
      if (st.courier && st.letter < 3) { px(ctx, BIRD_X - 8, st.y + 12, 16, 11, INK); px(ctx, BIRD_X - 6, st.y + 14, 12, 7, LETTER_COLORS[st.letter]); }
      if (st.boostT > 0 && Math.random() < 0.5) parts.burst(BIRD_X - 18, st.y, 1, '#ffffff', 30, 0, 0.35); // cosmetic trail
      parts.step(dt, -st.speed * 0.4);
      parts.draw(ctx);
      ctx.restore();
      if (flash > 0) { flash -= dt; ctx.globalAlpha = Math.max(0, flash) * 0.6; ctx.strokeStyle = DANGER; ctx.lineWidth = 6; ctx.strokeRect(3, 3, VIEW.w - 6, VIEW.h - 6); ctx.globalAlpha = 1; ctx.lineWidth = 1; }
    },
    reset() { parts.clear(); shake = 0; flash = 0; },
  };
}
