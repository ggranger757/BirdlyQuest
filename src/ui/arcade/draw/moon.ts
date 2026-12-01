// Moon Cup drawers: Night Watch, Plumage Pairs, Hawk Eye, Echo Chase.
import type { Sim } from '../../../core/arcade/types';
import type { NightState } from '../../../core/arcade/games/night-watch';
import { OWL, REACH, preyXY, ringPhase } from '../../../core/arcade/games/night-watch';
import type { PairsState, Plume } from '../../../core/arcade/games/plumage-pairs';
import { GRID, cellAt } from '../../../core/arcade/games/plumage-pairs';
import type { HawkState } from '../../../core/arcade/games/hawk-eye';
import { AREA, cellPos } from '../../../core/arcade/games/hawk-eye';
import type { EchoState } from '../../../core/arcade/games/echo-chase';
import { BX, tunnelAt } from '../../../core/arcade/games/echo-chase';
import { C, H, Kit, W, panel, px, text, type DrawEnv } from '../kit';
import { drawBird, flyFrame, idleFrame, FRAME } from '../render';
import { ART, M, blit, pring, spr, tile } from '../sprites';
import type { Drawer } from './hedgerow';

export function nightDrawer(env: DrawEnv, sim: Sim<NightState>): Drawer {
  const kit = new Kit(env.reduced);
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, 0, 0.55);
    // the listening cone, drawn in whole-pixel scanlines
    const tol = (st.tol * Math.PI) / 180, f = (st.face * Math.PI) / 180;
    ctx.fillStyle = 'rgba(185,168,255,.13)';
    for (let y = OWL.y - REACH; y < OWL.y - 16; y += 2) {
      const dy = OWL.y - y, a = Math.tan(Math.max(-1.4, f - tol)) * dy, b = Math.tan(Math.min(1.4, f + tol)) * dy;
      ctx.fillRect(Math.round((OWL.x + a) / 2) * 2, y, Math.max(2, Math.round((b - a) / 2) * 2), 2);
    }
    const p = st.prey;
    if (p) {
      const pos = preyXY(p), age = st.t - p.born;
      for (let k = 0; k < 2; k++) { const rr = 8 + (((age * 40) + k * 15) % 30); pring(ctx, pos.x, pos.y, rr, `rgba(230,212,255,${0.6 - rr / 60})`, 2); }
      const inCone = Math.abs(st.face - p.ang) <= st.tol * 1.6;
      blit(ctx, inCone ? ART.vole() : ART.rustle(), pos.x, pos.y, 2);
      const ring = ringPhase(st, p), rr = 14 + ring * 34;
      pring(ctx, pos.x, pos.y, rr, ring < 0.18 ? C.white : C.gold, ring < 0.18 ? 4 : 2);
    }
    drawBird(ctx, env.bird, st.pounce > 0 ? FRAME.hop : idleFrame(kit.ms), OWL.x, OWL.y - (st.pounce > 0 ? 10 : 0), 3, st.face < 0, Math.max(-18, Math.min(18, st.face * 0.25)));
    kit.end(ctx, dt);
  };
}

const PLUME_BASE = ['#C8743A', '#3E6AA8', '#5E8F2A', '#8A3A6A', '#B89A3A', '#4A4A5A'];
const PLUME_TIP = ['#FBF5E6', '#141018', '#E0483A', '#FFD23F'];
export const plumeArt = (p: Plume) => spr(`plume${p.base}${p.stripes}${p.tip}${p.spot}`, 12, 24, (s) => {
  const base = { base: PLUME_BASE[p.base] } as any, tip = { base: PLUME_TIP[p.tip], flat: true } as any;
  s.poly([[6, 0], [11, 6], [10, 17], [6, 22], [2, 17], [1, 6]], base);
  for (let k = 0; k < p.stripes; k++) { const y = 7 + k * 4; s.line(2, y, 10, y - 1, { base: '#141018', flat: true } as any); }
  for (let y = 0; y < 4; y++) for (let x = 0; x < 12; x++) if (s.has(x, y)) s.px(x, y, tip);
  if (p.spot) s.ellipse(6, 13, 1.6, 1.6, { base: '#FBF5E6', flat: true } as any);
  s.line(6, 2, 6, 23, M.quill);
});

export function pairsDrawer(env: DrawEnv, sim: Sim<PairsState>): Drawer {
  const kit = new Kit(env.reduced); let react = 0;
  return (ctx, dt) => {
    const st = sim.state;
    if (st.fx.some((f) => f.k === 'perfect')) react = 0.3;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, 0, 0.35);
    panel(ctx, GRID.x - 10, GRID.y - 10, GRID.w + 20, GRID.h + 20, '#3a2a1e');
    tile(ctx, ART.barkTile(), GRID.x - 8, GRID.y - 8, GRID.w + 16, GRID.h + 16);
    st.cards.forEach((c, i) => {
      const cell = cellAt(st, i);
      const show = c.open || c.done || st.peek > 0;
      const sc = cell.h >= 62 ? 2 : 1;
      if (show) {
        panel(ctx, cell.x - cell.w / 2 + 4, cell.y - cell.h / 2 + 4, cell.w - 8, cell.h - 8, c.done ? '#e8dcc0' : C.cream);
        blit(ctx, plumeArt(c.plume), cell.x, cell.y, cell.h >= 80 ? 3 : 2);
        if (c.done) pring(ctx, cell.x, cell.y, Math.min(cell.w, cell.h) / 2 - 2, C.gold, 2);
      } else blit(ctx, ART.card(), cell.x, cell.y, sc === 2 && cell.h >= 80 ? 3 : 2);
    });
    drawBird(ctx, env.bird, react > 0 ? FRAME.flick : idleFrame(kit.ms), W - 34, GRID.y - 26, 2, true);
    react = Math.max(0, react - dt);
    if (st.peek > 0) text(ctx, 'MEMORISE!', W / 2, GRID.y - 26, C.gold, 14);
    kit.end(ctx, dt);
  };
}

export function hawkDrawer(env: DrawEnv, sim: Sim<HawkState>): Drawer {
  const kit = new Kit(env.reduced);
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, st.t * 5, 0.15);
    const rd = st.round;
    if (rd) {
      const sc = rd.n <= 3 ? 2 : 1;
      for (let i = 0; i < rd.cells.length; i++) {
        const c = cellPos(rd.n, i), a = env.atlas(rd.cells[i]);
        blit(ctx, ART.perch(), c.x, c.y + (sc === 2 ? 28 : 16), sc === 2 ? 2 : 1);
        if (a) drawBird(ctx, a, idleFrame(kit.ms + i * 130), c.x, c.y, sc, rd.flip[i]);
        if (rd.found.includes(i)) pring(ctx, c.x, c.y, c.s / 2 - 4, C.gold, 4);
      }
      const left = Math.max(0, 1 - (st.t - rd.start) / st.limit);
      panel(ctx, AREA.x, AREA.y - 22, AREA.w, 8, '#262046');
      px(ctx, AREA.x, AREA.y - 22, Math.round((AREA.w * left) / 2) * 2, 8, left > 0.35 ? C.leaf : C.gold);
      if (rd.count) text(ctx, 'COUNT ROUND', W / 2, AREA.y - 36, C.gold);
    } else text(ctx, 'READY…', W / 2, H / 2, C.cream, 14);
    kit.end(ctx, dt);
  };
}

export function echoDrawer(env: DrawEnv, sim: Sim<EchoState>): Drawer {
  const kit = new Kit(env.reduced);
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, st.x * 0.4, 0.82);
    // the echo: a ring that sweeps out, lighting rock it passes; it fades after
    const reach = st.echoT < 0.6 ? (st.echoT / 0.6) * 420 : 420;
    const fade = st.echoT < 0.6 ? 1 : Math.max(0, 1 - (st.echoT - 0.6) / 1.4);
    for (let sx = 0; sx < W; sx += 4) {
      const t = tunnelAt(st, st.x + sx - BX);
      const top = Math.round((t.mid - t.half) / 2) * 2, bot = Math.round((t.mid + t.half) / 2) * 2;
      const lit = Math.abs(sx - BX) <= reach ? fade : 0;
      const a = 0.16 + lit * 0.84;
      ctx.globalAlpha = a; px(ctx, sx, 0, 4, top, '#2e2850'); px(ctx, sx, bot, 4, H - bot, '#2e2850');
      ctx.globalAlpha = Math.max(0.25, a); px(ctx, sx, top - 4, 4, 4, '#9a6af0'); px(ctx, sx, bot, 4, 4, '#9a6af0');
      if (lit > 0.3 && (Math.floor((st.x + sx) / 4) % 23) === 0) { ctx.globalAlpha = lit; blit(ctx, ART.crystal(), sx, top - 16, 2); blit(ctx, ART.crystal(), sx + 30, bot + 14, 2, { flip: true }); }
      ctx.globalAlpha = 1;
      if ((Math.floor((st.x + sx) / 4) % 4) === 0) px(ctx, sx, Math.round(t.mid / 2) * 2, 2, 2, 'rgba(124,247,192,.45)'); // the airflow line
    }
    for (const m of st.moths) { if (m.got) continue; const sx = m.x - st.x + BX; if (sx < -10 || sx > W + 10) continue; blit(ctx, ART.mothS(), sx, m.y + Math.round(Math.sin(kit.ms / 120 + m.x) * 1) * 2, 2, { alpha: 0.75 + fade * 0.25 }); }
    if (st.echoT < 0.7) pring(ctx, BX, st.y, st.echoT * 600, `rgba(124,247,192,${1 - st.echoT / 0.7})`, 2);
    drawBird(ctx, env.bird, flyFrame(kit.ms, st.slow > 0 ? 90 : 55), BX, st.y, 2, false, 0, st.safe > 0 && Math.floor(kit.ms / 80) % 2 ? 0.5 : 1);
    kit.end(ctx, dt);
  };
}
