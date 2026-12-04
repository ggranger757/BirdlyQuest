// Hedgerow Cup drawers: Nest & Nook, Beak & Berry, Egg Roll, Drumline. All objects are pixel sprites (sprites.ts).
import type { NestState, Piece } from '../../../core/arcade/games/nest-nook';
import { CENTER, TRAY_X, TRAY_Y } from '../../../core/arcade/games/nest-nook';
import type { BeakState, Food } from '../../../core/arcade/games/beak-berry';
import { BEAKS, CATCH_Y } from '../../../core/arcade/games/beak-berry';
import type { EggState } from '../../../core/arcade/games/egg-roll';
import { BRANCH, NEST } from '../../../core/arcade/games/egg-roll';
import type { DrumState } from '../../../core/arcade/games/drumline';
import { HIT_Y, LANES } from '../../../core/arcade/games/drumline';
import { C, H, Kit, W, panel, px, text, type DrawEnv } from '../kit';
import { drawBird, idleFrame, FRAME } from '../render';
import { ART, M, blit, pdisc, pring, tile } from '../sprites';
import type { Sim } from '../../../core/arcade/types';

export type Drawer = (ctx: CanvasRenderingContext2D, dt: number) => void;

export const pieceArt = (p: Piece) => (p === 'twig' ? ART.twig() : p === 'moss' ? ART.moss() : ART.feather());
export const foodArt = (f: Food) => (f === 'seed' ? ART.seed() : f === 'nectar' ? ART.flower() : f === 'worm' ? ART.worm() : ART.berry());

export function nestDrawer(env: DrawEnv, sim: Sim<NestState>): Drawer {
  const kit = new Kit(env.reduced); let peck = 0;
  const drops = Array.from({ length: 40 }, (_, i) => ({ x: (i * 97) % W, y: (i * 53) % H }));
  return (ctx, dt) => {
    const st = sim.state;
    if (st.fx.some((f) => f.k === 'perfect' || f.k === 'good')) peck = 0.2;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, 0, st.rain ? 0.45 : 0.3);
    const bw = Math.min(98, 74 + st.ring * 6);
    tile(ctx, ART.branch(), 0, CENTER.y + 70, W, 14);
    blit(ctx, ART.nestBowl(bw), CENTER.x, CENTER.y + 22, 3, { ay: 0 });
    text(ctx, `RING ${st.ring}`, CENTER.x, CENTER.y + 104, C.cream);
    // empty slots first, then filled pieces on top (they overlap like a real weave), then the glowing slot
    st.slots.forEach((s, i) => {
      if (s.fill || i === st.glow) return;
      if (s.kind === 'twig') { px(ctx, s.x - 22, s.y - 6, 44, 12, C.ink); for (let k = -18; k < 18; k += 8) px(ctx, s.x + k, s.y - 2, 4, 4, 'rgba(255,255,255,.5)'); }
      else { pdisc(ctx, s.x, s.y, 12, C.ink); pring(ctx, s.x, s.y, 10, 'rgba(255,255,255,.5)', 2); }
    });
    st.slots.forEach((s) => { if (s.fill) { blit(ctx, pieceArt(s.fill), s.x, s.y, 3); if (s.loose) text(ctx, '!', s.x + 22, s.y - 16, C.red, 16); } });
    const g = st.glow >= 0 ? st.slots[st.glow] : null;
    if (g && !g.fill) {
      const pulse = Math.floor(kit.ms / 160) % 2;
      if (g.kind === 'twig') { px(ctx, g.x - 26, g.y - 10, 52, 20, C.ink); px(ctx, g.x - 22, g.y - 6, 44, 12, pulse ? C.gold : '#B8860B'); }
      else { pdisc(ctx, g.x, g.y, 16, C.ink); pdisc(ctx, g.x, g.y, 12, pulse ? C.gold : '#B8860B'); }
      const left = Math.max(0, 1 - st.glowT / st.limit), n = 20, on = Math.ceil(left * n);
      for (let k = 0; k < on; k++) { const a = -Math.PI / 2 + (k / n) * Math.PI * 2; px(ctx, Math.round((g.x + Math.cos(a) * 30) / 2) * 2 - 2, Math.round((g.y + Math.sin(a) * 30) / 2) * 2 - 2, 4, 4, C.white); }
      const lbl = g.kind === 'twig' ? 'TWIG HERE' : 'MOSS / FEATHER';
      panel(ctx, g.x - 52, g.y - 62, 104, 20, C.ink); text(ctx, lbl, g.x, g.y - 52, C.gold);
    }
    drawBird(ctx, env.bird, peck > 0 ? FRAME.peck : idleFrame(kit.ms), 30, CENTER.y + 62, 2, false);
    peck = Math.max(0, peck - dt);
    panel(ctx, 6, TRAY_Y - 52, W - 12, 104, '#1a1530');
    st.tray.forEach((p, i) => {
      if (st.held === i) return;
      // gold-framing the piece that fits is an Assist cue: without Assist, matching piece to slot is the skill
      const want = !!env.assist && st.glow >= 0 && (st.slots[st.glow].kind === 'twig' ? p === 'twig' : p !== 'twig');
      panel(ctx, TRAY_X[i] - 48, TRAY_Y - 46, 96, 92, want ? '#4a4280' : '#262046');
      if (want) { px(ctx, TRAY_X[i] - 48, TRAY_Y - 46, 96, 4, C.gold); px(ctx, TRAY_X[i] - 48, TRAY_Y + 42, 96, 4, C.gold); }
      blit(ctx, pieceArt(p), TRAY_X[i], TRAY_Y - 10, p === 'feather' ? 3 : 4);
      text(ctx, p.toUpperCase(), TRAY_X[i], TRAY_Y + 30, want ? C.gold : C.cream);
    });
    if (st.held != null) blit(ctx, pieceArt(st.tray[st.held]), st.hx, st.hy - 30, 4);
    if (st.rain) for (const d of drops) { d.y = (d.y + dt * 420) % H; d.x = (d.x + dt * 80) % W; px(ctx, d.x, d.y, 2, 8, 'rgba(170,205,255,.7)'); }
    kit.end(ctx, dt);
  };
}

export function beakDrawer(env: DrawEnv, sim: Sim<BeakState>): Drawer {
  const kit = new Kit(env.reduced); let peck = 0, lastX = 180, face = false, moving = 0;
  return (ctx, dt) => {
    const st = sim.state;
    if (st.fx.some((f) => f.k === 'perfect' || f.k === 'good')) peck = 0.18;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, st.t * 6, 0.25);
    tile(ctx, ART.barkTile(), 0, CATCH_Y + 22, W, H - CATCH_Y - 22);
    tile(ctx, ART.moss(), 0, CATCH_Y + 16, W, 10);
    for (const it of st.items) if (!it.done) blit(ctx, foodArt(it.food), it.x, it.y, 2);
    if (Math.abs(st.bx - lastX) > 0.5) { face = st.bx < lastX; moving = 0.12; } lastX = st.bx; moving -= dt;
    drawBird(ctx, env.bird, peck > 0 ? FRAME.peck : moving > 0 ? FRAME.hop : idleFrame(kit.ms), st.bx, CATCH_Y + 2, 2, face);
    peck = Math.max(0, peck - dt);
    panel(ctx, W / 2 - 84, 10, 168, 44, '#1a1530');
    blit(ctx, foodArt(BEAKS[st.beak].food), W / 2 - 60, 32, 3);
    text(ctx, BEAKS[st.beak].name, W / 2 + 16, 26, C.gold);
    text(ctx, `eats ${BEAKS[st.beak].food}`, W / 2 + 16, 40, C.cream);
    kit.end(ctx, dt);
  };
}

export function eggDrawer(env: DrawEnv, sim: Sim<EggState>): Drawer {
  const kit = new Kit(env.reduced);
  const leaves = Array.from({ length: 12 }, (_, i) => ({ x: (i * 131) % W, y: 60 + ((i * 71) % 180) }));
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, 0, 0.15);
    for (const l of leaves) { l.x = (l.x + st.wind * dt * 3 + W) % W; l.y += Math.sin(kit.ms / 300 + l.x) * 0.3; px(ctx, l.x, l.y, 4, 2, C.leaf); px(ctx, l.x + 2, l.y - 2, 2, 2, '#c8f07a'); }
    const wn = Math.round(Math.abs(st.wind) / 12);
    panel(ctx, W / 2 - 74, 10, 148, 28, '#1a1530');
    text(ctx, st.wind < -3 ? `${'◀'.repeat(Math.min(5, wn))} WIND` : st.wind > 3 ? `WIND ${'▶'.repeat(Math.min(5, wn))}` : 'CALM', W / 2, 24, C.cream);
    const sway = Math.round(st.tilt * 2) * 2;
    tile(ctx, ART.branch(), BRANCH.x0 - 6, BRANCH.y + 8 + sway / 2, BRANCH.x1 - BRANCH.x0 + 12, 14);
    blit(ctx, ART.nest(), (NEST.x0 + NEST.x1) / 2, BRANCH.y + 8 + sway / 2, 2, { ay: 0.2 });
    for (const f of st.fluff) if (!f.got) blit(ctx, ART.fluff(), f.x, BRANCH.y + 4 + sway / 2, 2);
    if (st.respawn <= 0 || st.x < NEST.x0) {
      const bob = Math.round(Math.abs(Math.sin(st.spin)) * 2) * 2;
      blit(ctx, ART.egg(), st.x, BRANCH.y - 4 - bob + sway / 2, 2);
    }
    const spd = Math.min(1, Math.abs(st.v) / 80);
    panel(ctx, 20, BRANCH.y + 64, W - 40, 12, '#262046');
    px(ctx, 20, BRANCH.y + 64, Math.round(((W - 40) * spd) / 2) * 2, 12, spd < 0.3 ? C.leaf : spd < 0.55 ? C.gold : C.red);
    text(ctx, spd < 0.3 ? 'GENTLE' : spd < 0.55 ? 'BRISK' : 'TOO FAST', W / 2, BRANCH.y + 88, C.cream);
    drawBird(ctx, env.bird, idleFrame(kit.ms), NEST.x1 + 6, BRANCH.y - 24 + sway / 2, 2, true);
    text(ctx, '◀ NUDGE', 54, H - 24, C.cream); text(ctx, 'NUDGE ▶', W - 54, H - 24, C.cream);
    for (let y = H - 64; y < H - 8; y += 8) px(ctx, W / 2 - 1, y, 2, 4, 'rgba(255,255,255,.4)');
    kit.end(ctx, dt);
  };
}

export function drumDrawer(env: DrawEnv, sim: Sim<DrumState>): Drawer {
  const kit = new Kit(env.reduced); let peck = 0; const flash = [0, 0, 0];
  return (ctx, dt) => {
    const st = sim.state;
    for (const f of st.fx) if (f.k === 'perfect' || f.k === 'good') { peck = 0.12; const l = LANES.indexOf(f.x); if (l >= 0) flash[l] = 0.15; }
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, 0, 0.45);
    LANES.forEach((x, i) => {
      ctx.globalAlpha = 0.85; tile(ctx, ART.barkTile(), x - 32, 0, 64, H); ctx.globalAlpha = 1;
      px(ctx, x - 34, 0, 2, H, C.ink); px(ctx, x + 32, 0, 2, H, C.ink);
      if (flash[i] > 0) { ctx.globalAlpha = Math.min(1, flash[i] * 5) * 0.4; px(ctx, x - 32, 0, 64, H, C.gold); ctx.globalAlpha = 1; flash[i] -= dt; }
      blit(ctx, ART.drumTarget(), x, HIT_Y, 3);
    });
    const span = HIT_Y - 30;
    for (const n of st.notes) {
      if (n.judged && !n.holding) continue;
      const y = HIT_Y - ((n.t - st.t) / st.travel) * span;
      if (y < -40 || y > H + 20) continue;
      const x = LANES[n.lane];
      if (n.len) { const y2 = HIT_Y - ((n.t + n.len - st.t) / st.travel) * span; const top = Math.round(y2 / 2) * 2, h = Math.max(0, Math.round((Math.min(y, HIT_Y) - y2) / 2) * 2); px(ctx, x - 8, top, 16, h, C.ink); px(ctx, x - 6, top, 12, h, n.holding ? C.gold : '#9a6af0'); }
      if (!n.holding) blit(ctx, n.len ? ART.drumNote(M.gemViolet, 'v') : ART.drumNote(), x, y, 2);
    }
    drawBird(ctx, env.bird, peck > 0 ? FRAME.peck : idleFrame(kit.ms), W - 24, HIT_Y - 64, 2, true);
    peck = Math.max(0, peck - dt);
    kit.end(ctx, dt);
  };
}
