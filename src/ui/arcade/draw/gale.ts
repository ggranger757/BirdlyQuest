// Gale Cup drawers: Thermal Ladder (a climb) and Stoop (a dive). Pigeon Post uses the Windward Dash drawer.
import type { Sim } from '../../../core/arcade/types';
import type { ThermalState } from '../../../core/arcade/games/thermal-ladder';
import { BIRD_Y as TBY, CHECK, thermalX } from '../../../core/arcade/games/thermal-ladder';
import type { StoopState } from '../../../core/arcade/games/stoop';
import { BIRD_Y as SBY, DIVE, ringXAt } from '../../../core/arcade/games/stoop';
import { C, H, Kit, W, panel, px, text, type DrawEnv } from '../kit';
import { drawBird, flyFrame } from '../render';
import { ART, blit, pring } from '../sprites';
import type { Drawer } from './hedgerow';

export function thermalDrawer(env: DrawEnv, sim: Sim<ThermalState>): Drawer {
  const kit = new Kit(env.reduced);
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    const sink = Math.min(H, Math.round(st.alt * 0.25 / 2) * 2);
    px(ctx, 0, 0, W, H, '#3b3266');
    ctx.save(); ctx.translate(0, sink); kit.bg(ctx, env.scene, 0, 0); ctx.restore();
    ctx.globalAlpha = Math.min(0.55, 0.15 + st.alt / 9000); px(ctx, 0, 0, W, H, C.ink); ctx.globalAlpha = 1;
    const sy = (a: number) => Math.round((TBY - (a - st.alt)) / 2) * 2;
    for (let a = Math.floor((st.alt - 200) / 100) * 100; a < st.alt + 400; a += 100) {
      if (a <= 0) continue; const y = sy(a);
      if (a % CHECK === 0) { for (let x = 0; x < W; x += 8) px(ctx, x, y, 4, 2, C.gold); blit(ctx, ART.marker(), 18, y - 14, 2); text(ctx, `${a} m`, 52, y - 10, C.gold); }
      else px(ctx, 0, y, 12, 2, 'rgba(255,255,255,.35)');
    }
    for (const t of st.thermals) {
      const y0 = sy(t.a1), y1 = sy(t.a0);
      if (y1 < -20 || y0 > H + 20) continue;
      const x = Math.round(thermalX(st, t) / 2) * 2, w = Math.round(t.w / 4) * 2;
      // two sine-offset shimmer columns, stepped in whole pixels
      for (let y = Math.max(0, y0); y < Math.min(H, y1); y += 4) {
        const o = Math.round(Math.sin(y / 18 + kit.ms / 260) * 3) * 2;
        ctx.globalAlpha = 0.2; px(ctx, x - w + o, y, w * 2, 4, '#ffb36b');
        ctx.globalAlpha = 0.3; px(ctx, x - w / 3 - o, y, (w * 2) / 3, 4, '#ffe08a');
      }
      ctx.globalAlpha = 1;
      for (let k = 0; k < 6; k++) { const ly = y1 - ((kit.ms / 8 + k * 47) % Math.max(1, y1 - y0)); const lx = x + Math.sin(kit.ms / 300 + k) * t.w * 0.35; px(ctx, lx, ly, 4, 2, C.leaf); px(ctx, lx + 2, ly - 2, 2, 2, '#c8f07a'); }
    }
    for (const s of st.seeds) { if (s.got) continue; const y = sy(s.a); if (y < -10 || y > H + 10) continue; blit(ctx, ART.windSeed(), s.x, y + Math.round(Math.sin(kit.ms / 300 + s.x) * 2) * 2, 2); }
    for (const c of st.clouds) { const y = sy(c.a); if (y < -40 || y > H + 40) continue; blit(ctx, ART.storm(), c.x, y, 2, { alpha: c.hit ? 0.4 : 1 }); }
    drawBird(ctx, env.bird, flyFrame(kit.ms, st.inLift > 0 ? 110 : 55), st.x, TBY, 2, false, st.vy > 0 ? -8 : 10);
    panel(ctx, 20, H - 30, W - 40, 12, '#262046');
    const sp = Math.min(1, st.stamina / 100);
    px(ctx, 20, H - 30, Math.round(((W - 40) * sp) / 2) * 2, 12, sp > 0.4 ? C.leaf : sp > 0.2 ? C.gold : C.red);
    text(ctx, st.inLift > 0 ? 'RIDING THE THERMAL' : 'STAMINA', W / 2, H - 42, C.cream);
    kit.end(ctx, dt);
  };
}

export function stoopDrawer(env: DrawEnv, sim: Sim<StoopState>): Drawer {
  const kit = new Kit(env.reduced);
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    const rise = Math.min(1, st.depth / DIVE);
    px(ctx, 0, 0, W, H, '#1f5f8a');
    ctx.save(); ctx.translate(0, -Math.round(rise * 80) * 2); kit.bg(ctx, env.scene, st.dive * 120, 0.1); ctx.restore();
    const streak = Math.min(1, st.v / 600);
    ctx.globalAlpha = streak * 0.6;
    for (let k = 0; k < 10; k++) { const x = (k * 41 + 13) % W, y = H - ((kit.ms * st.v / 700 + k * 97) % (H + 40)); px(ctx, x, y, 2, 18 + streak * 26, '#ffffff'); }
    ctx.globalAlpha = 1;
    const sea = (y: number) => { px(ctx, 0, y, W, H - y, '#1f5f8a'); for (let x = 0; x < W; x += 12) px(ctx, x + (Math.floor(kit.ms / 200) % 2) * 6, y, 8, 2, '#9fd3e0'); };
    if (st.phase === 'dive') {
      for (const g of st.rings) {
        if (g.judged) continue;
        const y = SBY + (g.y - st.depth); if (y > H + 40) continue;
        const x = ringXAt(st, g);
        pring(ctx, x, y, g.r + 2, C.ink, 4, g.r * 0.32 + 2);
        pring(ctx, x, y, g.r, '#3fa0f0', 4, g.r * 0.32);
        pring(ctx, x, y, g.r * 0.35, C.gold, 2, g.r * 0.12);
      }
      const seaY = SBY + (DIVE - st.depth) + 40;
      if (seaY < H) sea(Math.round(seaY / 2) * 2);
      drawBird(ctx, env.bird, flyFrame(kit.ms, st.tuck ? 36 : 70), st.x, SBY, 2, false, st.tuck ? 18 : 6, 1, st.tuck ? 0.75 : 1);
      text(ctx, st.tuck ? 'TUCK' : 'FLARE', st.x, SBY - 34, st.tuck ? C.gold : C.cream);
    } else {
      sea(380);
      if (st.phase === 'fish') {
        const k = Math.min(1, st.phaseT / 0.75), y = 400 - Math.sin(Math.min(Math.PI, (st.phaseT / 1.5) * Math.PI)) * 70;
        blit(ctx, ART.fish(), 180, y, 2, { flip: true });
        pring(ctx, 180, 340, 10 + (1 - k) * 50, C.white, 2);
        text(ctx, 'TAP!', 180, 300, C.gold, 14);
      }
      drawBird(ctx, env.bird, flyFrame(kit.ms, 50), 180, st.phase === 'fish' ? 300 : 300 - st.phaseT * 120, 2, false, -10);
    }
    kit.end(ctx, dt);
  };
}
