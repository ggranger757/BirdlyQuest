// Skyring renderer: a dimmed dusk sky with aurora bands, three orbit tracks, a glowing sunseed, and star gates made
// of constellation dots. A shrinking approach ring around each star shows the timing without needing sound.
import type { Gate, OrbitFx, OrbitState } from '../../core/arcade/engines/orbit';
import { CENTER, ORBITS, VIEW, gateAngle } from '../../core/arcade/engines/orbit';
import { arcadeSfx, haptic } from '../../app/audio';
import { drawParallax, type SceneArt } from './parallax';
import { drawBird, flyFrame, Particles, px, star4, type Atlas } from './render';

export interface SkyEnv { birds: Atlas[]; scene: SceneArt; reduced: boolean }

const GOLD = '#ffd23f', AURORA = '#7cf7c0', VIOLET = '#b9a8ff', INK = '#0d0a16';
const rad = (d: number) => (d * Math.PI) / 180;
const at = (orbit: number, deg: number) => ({ x: CENTER.x + Math.cos(rad(deg)) * ORBITS[orbit].r, y: CENTER.y + Math.sin(rad(deg)) * ORBITS[orbit].r });

interface Label { text: string; x: number; y: number; life: number; color: string }

export function makeSkyDrawer(env: SkyEnv) {
  const parts = new Particles();
  const labels: Label[] = [];
  let sweep = 0, zoom = 0, ms = 0;

  function onFx(f: OrbitFx) {
    const p = at(f.orbit, f.angle);
    switch (f.k) {
      case 'perfect': arcadeSfx.perfect(f.combo); haptic(12); parts.burst(p.x, p.y, 12, GOLD, 100, 1, 0.5); labels.push({ text: 'PERFECT', x: p.x, y: p.y - 22, life: 0.7, color: GOLD }); if (!env.reduced) zoom = 0.3; break;
      case 'good': arcadeSfx.good(); haptic(6); parts.burst(p.x, p.y, 6, AURORA, 70, 0, 0.4); labels.push({ text: 'GOOD', x: p.x, y: p.y - 22, life: 0.6, color: AURORA }); break;
      case 'miss': arcadeSfx.miss(); haptic(18); parts.burst(p.x, p.y, 10, '#8a7fa8', 60, 0, 0.6); labels.push({ text: 'MISS', x: p.x, y: p.y - 22, life: 0.6, color: '#d9d2ee' }); break;
      case 'token': arcadeSfx.token(); labels.push({ text: 'SECOND WIND', x: p.x, y: p.y + 26, life: 0.9, color: '#b8f5ff' }); break;
      case 'moment': arcadeSfx.moment(); sweep = 1; break;
      case 'moment-clean': arcadeSfx.moment(); haptic([20, 40, 20]); sweep = 1.4; labels.push({ text: 'CONSTELLATION!', x: CENTER.x, y: CENTER.y - 170, life: 1.4, color: GOLD }); break;
      case 'stray': arcadeSfx.stray(); break;
    }
  }

  function gate(ctx: CanvasRenderingContext2D, st: OrbitState, g: Gate) {
    const a = gateAngle(g, st.t);
    const p = at(g.orbit, a);
    const age = g.judged ? st.t - (g.at ?? st.t) : 0;
    if (g.judged && age > 1.0) return;
    const appear = Math.min(1, (st.t - g.born) / 0.4);
    // window arc along the orbit (visual width = the real timing window)
    if (!g.judged) {
      const relSpeed = Math.abs(g.vang - ORBITS[g.orbit].dir * ORBITS[g.orbit].speed * st.speedMul);
      const goodDeg = Math.max(8, Math.min(36, relSpeed * st.goodWin * 2));
      const perfDeg = Math.max(4, Math.min(goodDeg, relSpeed * st.perfectWin * 2));
      ctx.lineCap = 'butt';
      ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(124,247,192,0.28)'; ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, ORBITS[g.orbit].r, rad(a - goodDeg / 2), rad(a + goodDeg / 2)); ctx.stroke();
      ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(255,210,63,0.55)'; ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, ORBITS[g.orbit].r, rad(a - perfDeg / 2), rad(a + perfDeg / 2)); ctx.stroke();
      ctx.lineWidth = 1;
    }
    // constellation dots + lines
    const lit = g.judged === 'perfect' ? 1 : g.judged === 'good' ? 0.55 : g.judged === 'miss' ? 0 : 0.35;
    const scatter = g.judged === 'miss' ? age * 40 : 0;
    ctx.globalAlpha = appear * (g.judged ? Math.max(0, 1 - age) : 1);
    ctx.strokeStyle = g.judged === 'perfect' ? GOLD : VIOLET;
    ctx.globalAlpha *= 0.4 + lit * 0.6;
    ctx.beginPath();
    g.dots.forEach(([dx, dy], i) => { const x = p.x + dx * (1 + scatter / 20), y = p.y + dy * (1 + scatter / 20); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    if (g.judged === 'perfect' || g.judged === 'good') ctx.closePath();
    ctx.stroke();
    for (const [dx, dy] of g.dots) px(ctx, p.x + dx * (1 + scatter / 20) - 1, p.y + dy * (1 + scatter / 20) - 1, 3, 3, g.judged === 'perfect' ? GOLD : '#e6d4ff');
    ctx.globalAlpha = appear;
    // heart-star (gold + four points: the "perfect" shape)
    if (!g.judged || g.judged === 'perfect') {
      const pulse = 1 + 0.15 * Math.sin(st.t * Math.PI * 4); // 120 BPM
      star4(ctx, p.x, p.y, 10 * pulse, INK); star4(ctx, p.x, p.y, 8 * pulse, GOLD);
    }
    // approach ring: shrinks to the star exactly when the bird arrives
    if (!g.judged) {
      const left = g.arrive - st.t;
      if (left < 1.2 && left > -0.2) {
        const rr = 9 + Math.max(0, left) * 38;
        ctx.globalAlpha = Math.min(1, 1.3 - left);
        ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(Math.round(p.x), Math.round(p.y), rr, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
      }
      if (g.pair) {
        ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
        ctx.fillText(g.orbit === 0 ? '◀ LEFT' : 'RIGHT ▶', Math.round(p.x), Math.round(p.y + (p.y > CENTER.y ? 26 : -18)));
      }
    }
    ctx.globalAlpha = 1;
  }

  return {
    draw(ctx: CanvasRenderingContext2D, st: OrbitState, dt: number) {
      ms += dt * 1000;
      for (const f of st.fx) onFx(f);
      st.fx.length = 0;
      ctx.font = '10px Silkscreen, monospace'; ctx.textBaseline = 'middle';
      ctx.save();
      if (zoom > 0) { zoom -= dt; const z = 1 + Math.max(0, zoom) * 0.1; ctx.translate(CENTER.x, CENTER.y); ctx.scale(z, z); ctx.translate(-CENTER.x, -CENTER.y); }
      drawParallax(ctx, env.scene, st.t * 14, VIEW.w, VIEW.h, { reduced: env.reduced });
      ctx.globalAlpha = 0.45; px(ctx, 0, 0, VIEW.w, VIEW.h, INK); ctx.globalAlpha = 1;
      // aurora bands
      for (let k = 0; k < 3; k++) {
        ctx.globalAlpha = 0.1 + (sweep > 0 ? 0.25 * Math.min(1, sweep) : 0);
        ctx.fillStyle = k === 1 ? VIOLET : AURORA;
        ctx.beginPath(); ctx.moveTo(0, 40 + k * 36);
        for (let x = 0; x <= VIEW.w; x += 20) ctx.lineTo(x, 40 + k * 36 + Math.sin(x / 50 + st.t * (0.6 + k * 0.2) + k) * 14);
        ctx.lineTo(VIEW.w, 80 + k * 36); ctx.lineTo(0, 80 + k * 36); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (sweep > 0) sweep -= dt;
      // orbit tracks: the one with the next star is brighter
      const next = st.gates.filter((g) => !g.judged).sort((a, b) => a.arrive - b.arrive)[0];
      ORBITS.forEach((o, i) => {
        ctx.globalAlpha = next?.orbit === i ? 0.75 : 0.28;
        ctx.strokeStyle = '#e6d4ff'; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, o.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      });
      ctx.globalAlpha = 1;
      // sunseed
      const halo = 18 + Math.sin(st.t * Math.PI * 4) * 2;
      ctx.globalAlpha = 0.25; ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, halo, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      px(ctx, CENTER.x - 7, CENTER.y - 10, 14, 20, INK); px(ctx, CENTER.x - 5, CENTER.y - 8, 10, 16, '#f2b33d'); px(ctx, CENTER.x - 3, CENTER.y - 6, 4, 8, '#fff3c4');
      for (const g of st.gates) gate(ctx, st, g);
      // birds (inner = yours)
      for (let i = 2; i >= 0; i--) {
        const a = st.birds[i], p = at(i, a);
        const vx = -Math.sin(rad(a)) * ORBITS[i].dir, vy = Math.cos(rad(a)) * ORBITS[i].dir;
        const tilt = Math.max(-18, Math.min(18, vy * (vx < 0 ? -18 : 18)));
        if (env.birds[i]) drawBird(ctx, env.birds[i], flyFrame(ms + i * 70), p.x, p.y, 2, vx < 0, tilt, i === 0 ? 1 : 0.9);
      }
      parts.step(dt);
      parts.draw(ctx);
      // floating judgments
      ctx.textAlign = 'center';
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i]; l.life -= dt; l.y -= dt * 20;
        if (l.life <= 0) { labels.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, l.life * 2);
        ctx.fillStyle = INK; ctx.fillText(l.text, Math.round(l.x) + 1, Math.round(l.y) + 1);
        ctx.fillStyle = l.color; ctx.fillText(l.text, Math.round(l.x), Math.round(l.y));
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    },
    reset() { parts.clear(); labels.length = 0; },
  };
}
