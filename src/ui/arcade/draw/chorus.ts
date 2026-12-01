// Chorus Cup drawers: Dawn Chorus (four singing pips), Courtship Stage (poses on a cleared stage), Murmuration.
import type { Sim } from '../../../core/arcade/types';
import type { CRState } from '../../../core/arcade/engines/callresponse';
import { DIRS, PADS } from '../../../core/arcade/engines/callresponse';
import type { MurmState } from '../../../core/arcade/games/murmuration';
import { C, H, Kit, W, panel, px, text, type DrawEnv } from '../kit';
import { drawBird, flyFrame, idleFrame, FRAME } from '../render';
import { ART, M, blit, parc, pring } from '../sprites';
import type { Drawer } from './hedgerow';

const PIP_MATS = [M.gemSky, M.gemRose, M.gemMint, M.gemGold];
const PIP_COL = ['#3fa0f0', '#f05a8a', '#3ed8a0', '#ffc21a'];

/** which note is lit right now (show phase), and which the player just sang */
function litNow(st: CRState): number | null {
  if (st.phase !== 'show') return null;
  const i = Math.floor((st.t - st.phaseAt) / st.beat), f = (st.t - st.phaseAt) / st.beat - i;
  return i >= 0 && i < st.phrase.length && f < 0.7 ? st.phrase[i].sym : null;
}

function beatRow(ctx: CanvasRenderingContext2D, st: CRState, y: number, icons: (sym: number, x: number, y: number) => void) {
  const n = st.phrase.length; if (!n) return;
  const gap = Math.min(40, 300 / n), x0 = W / 2 - ((n - 1) * gap) / 2;
  st.phrase.forEach((note, k) => {
    const x = x0 + k * gap;
    const shown = st.phase === 'show' ? k <= Math.floor((st.t - st.phaseAt) / st.beat) : false;
    panel(ctx, x - 15, y - 15, 30, 30, note.got === 'perfect' ? '#5a4a10' : note.got === 'miss' ? '#4a1420' : note.got ? '#1a4a3a' : '#262046');
    if (shown || note.got) icons(note.sym, x, y); else text(ctx, '?', x, y, C.dim, 14);
  });
  // the beat ball: bounces on every beat during the answer
  if (st.phase === 'answer') {
    const k = st.phrase.findIndex((nn) => !nn.got);
    if (k >= 0) { const x = x0 + k * gap, ph = Math.max(0, (st.phrase[k].at - st.t) / st.beat); blit(ctx, ART.star(M.gemGold, 'b', 7), x, y - 26 - Math.round(Math.abs(Math.sin(ph * Math.PI)) * 6) * 2, 2); }
  }
}

export function dawnDrawer(env: DrawEnv, sim: Sim<CRState>): Drawer {
  const kit = new Kit(env.reduced); let sing = 0; let sang: number | null = null;
  const host = env.team[1] ?? env.bird;
  return (ctx, dt) => {
    const st = sim.state;
    for (const f of st.fx) if (f.k === 'perfect' || f.k === 'good') { sing = 0.25; sang = PADS.findIndex((p) => p.x === f.x && p.y === f.y); }
    kit.begin(ctx, dt); kit.fx(st.fx);
    // the sky brightens with every perfect phrase
    kit.bg(ctx, env.scene, st.t * 4, Math.max(0.1, 0.45 - st.perfectPhrases * 0.04));
    const lit = litNow(st);
    drawBird(ctx, host, lit != null ? FRAME.flick : idleFrame(kit.ms), W / 2, 150, 3, false);
    text(ctx, st.phase === 'show' ? 'LISTEN' : st.phase === 'answer' ? 'SING IT BACK' : '', W / 2, 108, C.gold);
    PADS.forEach((p, i) => {
      blit(ctx, ART.perch(), p.x, p.y + 22, 3);
      const on = lit === i || (sing > 0 && sang === i);
      if (on) { pring(ctx, p.x, p.y, 30, PIP_COL[i], 4); pring(ctx, p.x, p.y, 36, PIP_COL[i], 2); }
      blit(ctx, ART.pip(PIP_MATS[i], String(i)), p.x, p.y, on ? 4 : 3);
      blit(ctx, ART.glyph(i), p.x, p.y + 1, 2, { alpha: 0.9 });
    });
    beatRow(ctx, st, 210, (sym, x, y) => { blit(ctx, ART.pip(PIP_MATS[sym], String(sym)), x, y, 1); blit(ctx, ART.glyph(sym), x, y, 1); });
    drawBird(ctx, env.bird, sing > 0 ? FRAME.flick : idleFrame(kit.ms), W / 2, 456, 2, false);
    sing = Math.max(0, sing - dt);
    kit.end(ctx, dt);
  };
}

export function courtDrawer(env: DrawEnv, sim: Sim<CRState>): Drawer {
  const kit = new Kit(env.reduced); let pose = 0, poseDir = 0;
  const crowd = ['norcar', 'blujay', 'eurrob', 'amegfi', 'cedwax', 'railor'].map((id) => env.atlas(id)).filter(Boolean) as NonNullable<ReturnType<DrawEnv['atlas']>>[];
  return (ctx, dt) => {
    const st = sim.state;
    for (const f of st.fx) if (f.k === 'perfect' || f.k === 'good') pose = 0.3;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, 0, 0.3);
    // spotlight
    ctx.globalAlpha = 0.12; for (let y = 40; y < 390; y += 4) { const w = 40 + (y - 40) * 0.35; px(ctx, W / 2 - w, y, w * 2, 4, '#fff6c0'); } ctx.globalAlpha = 1;
    blit(ctx, ART.stage(), W / 2, 392, 3);
    const lit = litNow(st);
    if (lit != null) { poseDir = lit; pose = 0.4; }
    // the pose: up = stretch tall, down = bow, left/right = turn and fan
    const d = DIRS[poseDir];
    const frame = pose > 0 ? (d === 'up' ? FRAME.hop : d === 'down' ? FRAME.peck : FRAME.flick) : idleFrame(kit.ms);
    const lift = pose > 0 && d === 'up' ? -12 : pose > 0 && d === 'down' ? 6 : 0;
    drawBird(ctx, env.bird, frame, W / 2, 352 + lift, 4, pose > 0 && d === 'left', 0);
    if (lit != null) blit(ctx, ART.arrow(DIRS[lit]), W / 2, 230, 5);
    pose = Math.max(0, pose - dt);
    beatRow(ctx, st, 120, (sym, x, y) => blit(ctx, ART.arrow(DIRS[sym]), x, y, 2));
    if (st.phase === 'free') text(ctx, 'FREESTYLE!', W / 2, 180, C.gold, 14);
    // the crowd: cheering hops on good moves
    crowd.forEach((a, i) => drawBird(ctx, a, st.combo > 0 && (Math.floor(kit.ms / 220) + i) % 3 === 0 ? FRAME.hop : idleFrame(kit.ms + i * 90), 30 + i * 60, 456, 1, i >= 3));
    kit.end(ctx, dt);
  };
}

export function murmDrawer(env: DrawEnv, sim: Sim<MurmState>): Drawer {
  const kit = new Kit(env.reduced);
  return (ctx, dt) => {
    const st = sim.state;
    kit.begin(ctx, dt); kit.fx(st.fx);
    kit.bg(ctx, env.scene, st.t * 8, 0.35);
    const g = st.gate;
    if (g) {
      const r = g.size * 1.6, left = Math.max(0, 1 - (st.t - g.born) / g.life);
      pring(ctx, g.x, g.y, r + 4, C.ink, 4);
      pring(ctx, g.x, g.y, r, g.kind === 'ball' ? '#ffc21a' : '#7cf7c0', 2);
      if (g.hold > 0) parc(ctx, g.x, g.y, r + 8, -Math.PI / 2, -Math.PI / 2 + (g.hold / 0.8) * Math.PI * 2, '#ffffff', 4);
      parc(ctx, g.x, g.y, r - 6, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2, 'rgba(255,255,255,.4)', 2);
      text(ctx, g.kind === 'ball' ? 'BALL' : 'CLOUD', g.x, g.y - r - 14, g.kind === 'ball' ? C.gold : C.mint);
    }
    const f = (Math.floor(kit.ms / 90) % 2) as 0 | 1;
    for (let i = 0; i < st.n; i++) blit(ctx, ART.starling(((i + f) % 2) as 0 | 1), st.pos[i * 2], st.pos[i * 2 + 1], 2, { flip: st.vel[i * 2] < 0 });
    drawBird(ctx, env.bird, flyFrame(kit.ms), st.lx, st.ly - 18, 1, false);
    // cohesion meter
    panel(ctx, 20, H - 26, W - 40, 10, '#262046');
    px(ctx, 20, H - 26, Math.round(((W - 40) * st.cohesion) / 2) * 2, 10, st.cohesion > 0.5 ? C.leaf : st.cohesion > 0.35 ? C.gold : C.red);
    text(ctx, st.down ? 'LEADING · TIGHTENING' : 'LOOSENING', W / 2, H - 40, C.cream);
    kit.end(ctx, dt);
  };
}
