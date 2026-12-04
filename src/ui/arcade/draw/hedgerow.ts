// Hedgerow Cup drawers: Flycatcher, Beak & Berry, Egg Roll, Drumline. All objects are pixel sprites (sprites.ts).
import type { BugKind, FlyState } from '../../../core/arcade/games/flycatcher';
import { PERCH } from '../../../core/arcade/games/flycatcher';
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

export const bugArt = (k: BugKind, f: 0 | 1) => (k === 'fly' ? ART.bugFly(f) : k === 'beetle' ? ART.bugBeetle(f) : k === 'moth' ? ART.bugMoth(f) : k === 'dragonfly' ? ART.bugDragonfly(f) : ART.bugBee(f));
export const foodArt = (f: Food) => (f === 'seed' ? ART.seed() : f === 'nectar' ? ART.flower() : f === 'worm' ? ART.worm() : ART.berry());

export function flyDrawer(env: DrawEnv, sim: Sim<FlyState>): Drawer {
  const kit = new Kit(env.reduced);
  const grass = Array.from({ length: 18 }, (_, i) => ({ x: 8 + i * 20 + ((i * 7) % 9), h: 8 + ((i * 13) % 12) }));
  const blooms = [{ x: 150, k: 'a' }, { x: 236, k: 'b' }, { x: 318, k: 'c' }];
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, st.t * 4, 0.2);
    // the meadow floor, the flowers and your bird's perch
    tile(ctx, ART.moss(), 0, 430, W, 10);
    px(ctx, 0, 440, W, H - 440, '#2E4A14');
    for (const g of grass) { px(ctx, g.x, 440 - g.h, 2, g.h, C.leaf); px(ctx, g.x + 4, 444 - g.h, 2, g.h - 4, '#5E8F2A'); }
    for (const b of blooms) { blit(ctx, ART.stem(), b.x, 438, 2, { ay: 1 }); blit(ctx, ART.flower(b.k === 'a' ? M.petal : b.k === 'b' ? M.petal2 : M.petal3, b.k), b.x, 382, 3); }
    px(ctx, PERCH.x - 4, PERCH.y + 10, 8, 440 - PERCH.y - 10, '#6B4426');
    blit(ctx, ART.perch(), PERCH.x, PERCH.y + 10, 3);
    // the bugs: big (3x), wings flapping, facing the way they fly; bees get a faint warning halo
    for (const g of st.bugs) {
      if (g.done) continue;
      const f = (Math.floor(kit.ms / (g.kind === 'moth' ? 140 : 70) + g.id) % 2) as 0 | 1;
      if (g.kind === 'bee') pring(ctx, g.x, g.y, 22, 'rgba(224,72,58,.35)', 2);
      if (g.kind === 'dragonfly') pring(ctx, g.x, g.y, 24 + (Math.floor(kit.ms / 120) % 2) * 2, 'rgba(255,210,63,.45)', 2);
      blit(ctx, bugArt(g.kind, f), g.x, g.y, 3, { flip: g.vx < 0 });
    }
    // your bird: waits on the perch, darts to each catch and loops back (a flycatcher's "sally")
    const dart = st.dart;
    let bx = PERCH.x, by = PERCH.y - 14, frame: number = idleFrame(kit.ms), face = false;
    if (dart) {
      const out = dart.t < 0.18, k = out ? dart.t / 0.18 : Math.min(1, (dart.t - 0.18) / 0.32);
      const fx = out ? PERCH.x : dart.x, fy = out ? PERCH.y - 14 : dart.y, tx = out ? dart.x : PERCH.x, ty = out ? dart.y : PERCH.y - 14;
      bx = fx + (tx - fx) * k; by = fy + (ty - fy) * k - Math.sin(k * Math.PI) * 18;
      frame = FRAME.fly; face = tx < fx;
    }
    drawBird(ctx, env.bird, frame, Math.round(bx / 2) * 2, Math.round(by / 2) * 2, 2, face);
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
