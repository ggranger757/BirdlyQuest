// Crown Cup drawers: Hover Sip, Sky Joust, and the relay (Aviary Relay, Champion's Gauntlet), which reuses each leg's
// own drawer and adds the baton handoff and stage cards.
import type { Sim } from '../../../core/arcade/types';
import type { HoverState } from '../../../core/arcade/games/hover-sip';
import type { JoustState, Flier } from '../../../core/arcade/games/sky-joust';
import { ARENA } from '../../../core/arcade/games/sky-joust';
import type { RelayState } from '../../../core/arcade/engines/relay';
import { HANDOFF, ZONE } from '../../../core/arcade/engines/relay';
import { GAME_BY_ID } from '../../../core/arcade/games';
import { C, H, Kit, W, panel, px, text, type DrawEnv } from '../kit';
import { drawBird, flyFrame, idleFrame, type Atlas } from '../render';
import { ART, M, blit, parc, pring, tile } from '../sprites';
import type { Drawer } from './hedgerow';

const BLOOM_MATS = [M.petal, M.petal2, M.petal3];

export function hoverDrawer(env: DrawEnv, sim: Sim<HoverState>): Drawer {
  const kit = new Kit(env.reduced);
  const grass = Array.from({ length: 30 }, (_, i) => ({ x: (i * 53) % W, h: 6 + ((i * 7) % 10) }));
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, 0, 0.1);
    const sway = Math.round((st.wx / 60) * 2);
    for (const g of grass) { px(ctx, g.x + sway, H - g.h * 2, 2, g.h * 2, C.leaf); px(ctx, g.x + sway + 2, H - g.h * 2 - 2, 2, 2, '#c8f07a'); }
    const f = st.flower;
    if (f) {
      blit(ctx, ART.stem(), f.x, f.y + 10, 2, { ay: 0 });
      blit(ctx, ART.bloom(BLOOM_MATS[f.hue], String(f.hue)), f.x, f.y, 2);
      pring(ctx, f.x, f.y - 10, f.r, 'rgba(255,255,255,.55)', 2);
      if (f.fill > 0) parc(ctx, f.x, f.y - 10, f.r + 8, -Math.PI / 2, -Math.PI / 2 + Math.min(1, f.fill) * Math.PI * 2, f.leaves ? C.mint : C.gold, 4);
      const left = Math.max(0, 1 - (st.t - f.born) / f.life);
      px(ctx, f.x - 20, f.y + 26, 40, 4, C.ink); px(ctx, f.x - 20, f.y + 26, Math.round((40 * left) / 2) * 2, 4, left > 0.3 ? C.leaf : C.red);
    }
    // the wind
    const wn = Math.min(5, Math.round(Math.hypot(st.wx, st.wy) / 40));
    panel(ctx, W / 2 - 74, 10, 148, 28, '#1a1530');
    text(ctx, wn === 0 ? 'STILL AIR' : st.wx < 0 ? `${'◀'.repeat(wn)} GUST` : `GUST ${'▶'.repeat(wn)}`, W / 2, 24, C.cream);
    drawBird(ctx, env.bird, flyFrame(kit.ms, 28), st.x, st.y, 2, st.vx < -20, Math.max(-18, Math.min(18, st.vx / 12)));
    kit.end(ctx, dt);
  };
}

function flier(ctx: CanvasRenderingContext2D, kit: Kit, a: Atlas, f: Flier, mine: boolean) {
  // the tail feather trails behind: that's what gets tagged
  blit(ctx, ART.tailFeather(), f.x - f.face * 22, f.y + 6, 2, { flip: f.face < 0 });
  if (f.dashT > 0) for (let k = 1; k <= 3; k++) drawBird(ctx, a, flyFrame(kit.ms, 30), f.x - f.vx * 0.02 * k, f.y - f.vy * 0.02 * k, 2, f.face < 0, 0, 0.25);
  const blink = f.safe > 0 && Math.floor(kit.ms / 80) % 2 === 0;
  drawBird(ctx, a, flyFrame(kit.ms, f.dashT > 0 ? 30 : 60), f.x, f.y, 2, f.face < 0, f.stun > 0 ? Math.sin(kit.ms / 40) * 18 : Math.max(-18, Math.min(18, f.vy / 14)), blink ? 0.45 : 1);
  if (f.guardT > 0) blit(ctx, ART.shield(), f.x, f.y, 3);
  if (f.stun > 0) for (let k = 0; k < 3; k++) blit(ctx, ART.star(M.gemGold, 's', 7), f.x + Math.cos(kit.ms / 120 + k * 2.1) * 18, f.y - 30 + Math.sin(kit.ms / 120 + k * 2.1) * 4, 1);
  text(ctx, mine ? 'YOU' : 'RIVAL', f.x, f.y - 40, mine ? C.gold : C.cream);
}

export function joustDrawer(env: DrawEnv, sim: Sim<JoustState>): Drawer {
  const kit = new Kit(env.reduced);
  const rival = env.team[1] ?? env.bird;
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, 0, 0.25);
    // the arena: banner posts at the corners, a chalk line around
    const { x0, y0, x1, y1 } = ARENA;
    for (let x = x0; x < x1; x += 8) { px(ctx, x, y0 - 4, 4, 2, 'rgba(255,255,255,.5)'); px(ctx, x, y1 + 20, 4, 2, 'rgba(255,255,255,.5)'); }
    for (let y = y0; y < y1 + 20; y += 8) { px(ctx, x0 - 18, y, 2, 4, 'rgba(255,255,255,.5)'); px(ctx, x1 + 18, y, 2, 4, 'rgba(255,255,255,.5)'); }
    for (const [x, y] of [[x0 - 18, y0 - 4], [x1 + 18, y0 - 4]]) blit(ctx, ART.marker(), x, y - 14, 2);
    flier(ctx, kit, rival, st.foe, false);
    flier(ctx, kit, env.bird, st.me, true);
    // scoreboard
    panel(ctx, W / 2 - 90, 8, 180, 30, '#1a1530');
    text(ctx, `YOU ${st.me.tags}  –  ${st.foe.tags} RIVAL`, W / 2, 18, C.cream);
    for (let k = 0; k < 3; k++) { const won = k < st.wins, lost = k >= 3 - st.losses; px(ctx, W / 2 - 22 + k * 16, 28, 10, 6, won ? C.gold : lost ? C.red : '#3a3266'); }
    if (st.phase === 'between' || st.phase === 'regroup') text(ctx, st.phase === 'between' ? `ROUND ${st.round + 1}` : 'REGROUP', W / 2, H / 2, C.gold, 14);
    kit.end(ctx, dt);
  };
}

export function relayDrawer(env: DrawEnv, sim: Sim<RelayState>, make: (id: string, env: DrawEnv, sim: Sim<any>) => Drawer | null): Drawer {
  const kit = new Kit(env.reduced);
  const squad = env.squad?.length ? env.squad : [env.bird];
  let legDraw: Drawer | null = null, legFor: Sim<any> | null = null;
  return (ctx, dt) => {
    const st = sim.state;
    if (st.phase === 'leg' && st.sim) {
      if (legFor !== st.sim) {
        legFor = st.sim;
        const bird = st.gauntlet ? env.bird : squad[st.i % squad.length];
        legDraw = make(st.legs[st.i].id, { ...env, bird, scene: env.sceneFor(st.legs[st.i].id) }, st.sim);
      }
      legDraw?.(ctx, dt);
      kit.fx(st.fx);
      return;
    }
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, st.t * 6, 0.35);
    if (st.phase === 'handoff') {
      const m = Math.min(1.1, st.phaseT / HANDOFF), out = squad[st.i % squad.length], next = squad[(st.i + 1) % squad.length];
      blit(ctx, ART.perch(), 240, 300, 3);
      drawBird(ctx, next, idleFrame(kit.ms), 240, 270, 2, true);
      const bx = 40 + m * 200 / ZONE.center * 0.98, by = 200 + Math.sin(m * Math.PI) * -40;
      drawBird(ctx, out, flyFrame(kit.ms, 40), Math.min(bx, 300), by, 2, false);
      blit(ctx, ART.baton(), Math.min(bx, 300) + 14, by + 16, 2);
      // the timing bar
      const bar = { x: 40, y: 380, w: 280 };
      panel(ctx, bar.x, bar.y, bar.w, 18, '#262046');
      px(ctx, bar.x + bar.w * (ZONE.center - ZONE.good), bar.y, Math.round((bar.w * ZONE.good * 2) / 2) * 2, 18, '#1a4a3a');
      px(ctx, bar.x + bar.w * (ZONE.center - ZONE.perfect), bar.y, Math.round((bar.w * ZONE.perfect * 2) / 2) * 2, 18, '#5a4a10');
      px(ctx, bar.x + Math.min(1, m) * bar.w - 2, bar.y - 6, 4, 30, C.white);
      text(ctx, 'TAP AT THE PERCH!', W / 2, bar.y + 36, C.gold);
      text(ctx, `LEG ${st.i + 2}: ${GAME_BY_ID[st.legs[st.i + 1].id].name.toUpperCase()}`, W / 2, 120, C.cream);
    } else if (st.phase === 'interlude') {
      panel(ctx, 30, 160, W - 60, 120, '#1a1530');
      text(ctx, `STAGE ${st.i + 2}`, W / 2, 190, C.gold, 20);
      text(ctx, GAME_BY_ID[st.legs[st.i + 1].id].name.toUpperCase(), W / 2, 226, C.cream);
      text(ctx, `RESILIENCE ✦ ${st.tokens}`, W / 2, 256, '#b8f5ff');
      blit(ctx, ART.crown(), W / 2, 120, 3);
    } else {
      blit(ctx, ART.trophy(), W / 2, H / 2 - 30, 4);
      text(ctx, st.gauntlet ? 'GAUNTLET COMPLETE' : 'RELAY COMPLETE', W / 2, H / 2 + 50, C.gold, 14);
    }
    tile(ctx, ART.branch(), 0, H - 14, W, 14);
    kit.end(ctx, dt);
  };
}
