// Hedgerow Cup drawers: Flycatcher, Beak & Berry, Berry Volley, Drumline (now in Chorus). All objects are pixel sprites (sprites.ts).
import type { BugKind, FlyState } from '../../../core/arcade/games/flycatcher';
import { PERCH } from '../../../core/arcade/games/flycatcher';
import type { BeakState, Food } from '../../../core/arcade/games/beak-berry';
import { BEAKS, CATCH_Y } from '../../../core/arcade/games/beak-berry';
import type { Paddle, VolleyState } from '../../../core/arcade/games/berry-volley';
import { FIELD } from '../../../core/arcade/games/berry-volley';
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

export function volleyDrawer(env: DrawEnv, sim: Sim<VolleyState>): Drawer {
  const kit = new Kit(env.reduced);
  const rival = env.atlas('houspa') ?? env.team[1] ?? env.bird;   // Pip's house sparrow
  const trail: { x: number; y: number }[] = [];
  /** A springy twig the width of the bird's reach, with gold tips so you can see exactly where it ends. */
  const twig = (p: Paddle, y: number, flash: boolean) => {
    const x0 = Math.round((p.x - p.w / 2) / 2) * 2, w = Math.round(p.w / 2) * 2;
    px(ctx0!, x0, y - 4, w, 8, '#17110A');
    px(ctx0!, x0 + 2, y - 2, w - 4, 4, flash ? C.gold : '#A0703C');
    px(ctx0!, x0 + 2, y - 2, w - 4, 2, flash ? '#FFF09A' : '#D4A060');
    px(ctx0!, x0, y - 4, 6, 8, C.gold); px(ctx0!, x0 + w - 6, y - 4, 6, 8, C.gold);
    for (let k = x0 + 10; k < x0 + w - 10; k += 14) px(ctx0!, k, y - 6, 4, 2, C.leaf);
  };
  let ctx0: CanvasRenderingContext2D | null = null;
  return (ctx, dt) => {
    const st = sim.state, b = st.ball; ctx0 = ctx;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, 0, 0.25);
    px(ctx, 0, 0, W, H, 'rgba(10,14,8,.18)');
    // the court: vine posts on the sides, a low hedge across the middle
    for (const x of [FIELD.left - 6, FIELD.right]) { px(ctx, x, 0, 6, H, '#2E4A14'); for (let y = 8; y < H; y += 24) px(ctx, x + (x < 100 ? 4 : -2), y, 4, 6, C.leaf); }
    for (let x = FIELD.left; x < FIELD.right; x += 16) { px(ctx, x, 236, 12, 8, (x / 16) % 2 ? '#3E6A1E' : '#4E7E26'); px(ctx, x + 2, 234, 4, 2, C.leaf); }
    if (st.rally >= 3) text(ctx, `RALLY ${st.rally}`, W / 2, 262, st.rally >= 8 ? C.gold : C.cream);
    // the rival (top) and you (bottom), each on a twig; a quick flap when they hit
    const fFlash = st.hitFlash?.who === 'foe', yFlash = st.hitFlash?.who === 'you';
    twig(st.foe, FIELD.foe, fFlash);
    drawBird(ctx, rival, fFlash ? FRAME.fly : idleFrame(kit.ms), Math.round(st.foe.x / 2) * 2, FIELD.foe - 8, 2, b.x < st.foe.x);
    twig(st.you, FIELD.you, yFlash);
    drawBird(ctx, env.bird, yFlash ? FRAME.fly : idleFrame(kit.ms), Math.round(st.you.x / 2) * 2, FIELD.you - 8, 2, b.x < st.you.x);
    // the berry and its trail (longer as the rally speeds up)
    if (b.live) {
      trail.push({ x: b.x, y: b.y }); while (trail.length > 4 + Math.min(8, st.rally)) trail.shift();
      trail.forEach((p, i) => px(ctx, Math.round(p.x / 2) * 2 - 2, Math.round(p.y / 2) * 2 - 2, 4, 4, i % 2 ? 'rgba(255,138,148,.45)' : 'rgba(196,44,60,.35)'));
      blit(ctx, ART.berry(), Math.round(b.x / 2) * 2, Math.round(b.y / 2) * 2, 2);
    } else {
      trail.length = 0;
      const n = Math.ceil(st.serveT * 3);
      if (st.t < st.seconds - 1.2) text(ctx, st.serveTo === 'you' ? `YOUR SERVE${n > 0 ? ' ' + '•'.repeat(Math.min(3, n)) : ''}` : 'RIVAL SERVES', W / 2, 212, C.cream);
    }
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
