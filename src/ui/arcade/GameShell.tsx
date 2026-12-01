// The Flight Circuit game shell: owns the canvas, the fixed-step loop, pause / resume, the tutorial overlay and the
// HUD. It never owns game rules. The HUD refreshes at most 10 times a second; the canvas never touches React state.
import { useEffect, useRef, useState } from 'react';
import type { ArcadeBird, Difficulty, GameMeta, HudModel, RunResult, Sim, SimSetup } from '../../core/arcade/types';
import { DIFF_MULT, MEDALS, scoreRun, windowBonus } from '../../core/arcade/scoring';
import { sceneFor } from '../../core/arcade/games';
import { CUP_BY_ID } from '../../core/arcade/cups';
import { createDash, dashConfig } from '../../core/arcade/games/windward-dash';
import { createSkyring } from '../../core/arcade/games/skyring';
import { VIEW } from '../../core/arcade/engines/runner';
import type { RaceState } from '../../core/arcade/engines/runner';
import type { OrbitState } from '../../core/arcade/engines/orbit';
import { speciesById } from '../../data/provider';
import { arcadeSfx, battleMusic, haptic, unlockAudio } from '../../app/audio';
import { getState, useGame } from '../../app/store';
import { trainerLevel } from '../../core/xp';
import { birdTokens, hasAffinity, markArcadeSeen } from '../../app/arcade';
import { useReducedMotion } from '../components';
import { ArcadeInput } from './input';
import { makeAtlas } from './render';
import { loadScene } from './parallax';
import { makeDashDrawer } from './draw-dash';
import { makeSkyDrawer } from './draw-sky';

const MUSIC: Record<string, string> = {
  hedgerow: 'music/battle/default-1.mp3', gale: 'music/battle/battle-4.mp3', chorus: 'music/battle/battle-6.mp3',
  moon: 'music/battle/battle-8.mp3', crown: 'music/battle/elven.mp3',
};

interface Engine { sim: Sim<any>; draw: (ctx: CanvasRenderingContext2D, dt: number) => void }

function makeEngine(meta: GameMeta, setup: SimSetup, bird: ArcadeBird, reduced: boolean): Engine {
  const sp = speciesById(bird.speciesId) ?? speciesById('houspa')!;
  const atlas = makeAtlas(sp, bird.parts);
  const cup = CUP_BY_ID[meta.cup];
  if (meta.id === 'windward-dash') {
    const sim = createDash(setup);
    const cfg = dashConfig();
    const rivals = cfg.hosts.map((h) => { const s = speciesById(h.bird); return s ? makeAtlas(s, undefined) : atlas; });
    const gullSp = speciesById('ribgul');
    const drawer = makeDashDrawer({ bird: atlas, rivals, gull: gullSp ? makeAtlas(gullSp) : null, scene: loadScene(sceneFor(meta, setup.difficulty)), reduced, accent: cup.accent });
    return { sim, draw: (ctx, dt) => drawer.draw(ctx, sim.state as RaceState, dt) };
  }
  const sim = createSkyring(setup);
  const partner = getState().partner;
  const pSp = (partner && speciesById(partner.speciesId)) || speciesById('houspa')!;
  const hostSp = speciesById(cup.host.bird) ?? sp;
  const drawer = makeSkyDrawer({
    birds: [atlas, makeAtlas(pSp, partner?.parts), makeAtlas(hostSp)], scene: loadScene(sceneFor(meta, setup.difficulty)), reduced,
  });
  return { sim, draw: (ctx, dt) => drawer.draw(ctx, sim.state as OrbitState, dt) };
}

type Phase = 'tutorial' | 'ready' | 'run' | 'paused' | 'resume' | 'end';

export function GameShell({ meta, difficulty, bird, seed, assist, tutorial, onEnd, onQuit, onRestart, onHowTo, registerPause }: {
  meta: GameMeta; difficulty: Difficulty; bird: ArcadeBird; seed: number; assist: boolean; tutorial: boolean;
  registerPause?: (fn: (() => boolean) | null) => void;
  onEnd: (r: RunResult) => void; onQuit: () => void; onRestart: () => void; onHowTo: () => void;
}) {
  const reduced = useReducedMotion();
  const dyslexia = useGame((s) => s.settings.dyslexiaFont);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>(tutorial ? 'tutorial' : 'ready');
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const [count, setCount] = useState(0);
  const [hud, setHud] = useState<HudModel | null>(null);
  const [announce, setAnnounce] = useState('');
  const input = useRef(new ArcadeInput());
  const engine = useRef<Engine | null>(null);
  const tokens = birdTokens(bird, meta.stat, assist);
  const affinity = hasAffinity(bird, meta.id);
  const mult = DIFF_MULT[difficulty];

  if (!engine.current) {
    const setup: SimSetup = { difficulty, tuning: meta.tuning[difficulty], seed, tokens, affinity, assist, windowBonus: windowBonus(bird.stats[meta.stat]), level: trainerLevel(getState().xp).level };
    engine.current = makeEngine(meta, setup, bird, reduced);
  }

  // canvas sizing: a fixed 360×480 world scaled once; backing store capped at 2× DPR
  useEffect(() => {
    const c = canvasRef.current!, stage = stageRef.current!;
    let t: ReturnType<typeof setTimeout> | null = null;
    const fit = () => {
      const w = stage.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(w * dpr); c.height = Math.round(((w * VIEW.h) / VIEW.w) * dpr);
      const ctx = c.getContext('2d')!; ctx.imageSmoothingEnabled = false;
      ctx.setTransform(c.width / VIEW.w, 0, 0, c.height / VIEW.h, 0, 0);
    };
    fit();
    const ro = new ResizeObserver(() => { if (t) clearTimeout(t); t = setTimeout(fit, 100); });
    ro.observe(stage);
    return () => { ro.disconnect(); if (t) clearTimeout(t); };
  }, []);

  // the loop
  useEffect(() => {
    const inp = input.current;
    inp.attach(stageRef.current!);
    inp.onPress = () => { unlockAudio(); if (phaseRef.current === 'run') haptic(6); };
    const ctx = canvasRef.current!.getContext('2d', { alpha: false } as CanvasRenderingContextSettings) as CanvasRenderingContext2D;
    const STEP = 1 / 60;
    let raf = 0, last = performance.now(), acc = 0, runT = 0, hudT = 0, ended = false, halfSaid = false;
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const e = engine.current!;
      let drawDt = 0;
      if (phaseRef.current === 'run' && !ended) {
        acc += dt * (tutorial && runT < 5 ? 0.75 : 1); // first run: the first five seconds are a little slower
        let steps = 0;
        while (acc >= STEP && steps < 3) { e.sim.update(STEP, inp.snapshot()); inp.endFrame(); acc -= STEP; steps++; runT += STEP; drawDt += STEP; }
        if (steps === 3) acc = 0;
        hudT += dt;
        if (hudT >= 0.1) { hudT = 0; setHud(e.sim.hud()); }
        if (!halfSaid && e.sim.hud().progress >= 0.5) { halfSaid = true; setAnnounce(`Halfway. Score ${Math.round(e.sim.hud().score * mult)}.`); }
        if (e.sim.done()) {
          ended = true;
          const raw = e.sim.result();
          const sc = scoreRun({ raw: raw.raw, max: raw.max, difficulty });
          setPhase('end');
          setAnnounce(`Run complete. ${sc.score} points.`);
          onEnd({ ...raw, gameId: meta.id, birdId: bird.id, difficulty, score: sc.score, stars: sc.stars, durationMs: Math.round(runT * 1000), seed, assisted: assist, at: new Date().toISOString() });
        }
      } else inp.endFrame();
      ctx.fillStyle = '#0d0a16'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      e.draw(ctx, drawDt);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    setHud(engine.current!.sim.hud());
    return () => { cancelAnimationFrame(raf); inp.detach(); };
  }, []);

  // countdowns
  useEffect(() => {
    if (phase !== 'ready' && phase !== 'resume') return;
    const n0 = phase === 'ready' ? 2 : 3;
    setCount(n0);
    let n = n0;
    arcadeSfx.count(false);
    const iv = setInterval(() => {
      n--;
      if (n <= 0) { clearInterval(iv); arcadeSfx.count(true); input.current.release(); setPhase('run'); setAnnounce(phase === 'ready' ? `${meta.name}. ${meta.tutorial}` : 'Resumed.'); }
      else { setCount(n); arcadeSfx.count(false); }
    }, phase === 'ready' ? 450 : 650);
    return () => clearInterval(iv);
  }, [phase]);

  // auto-pause when the app is hidden or loses focus
  useEffect(() => {
    const pause = () => { if (phaseRef.current === 'run' || phaseRef.current === 'resume' || phaseRef.current === 'ready') { input.current.release(); setPhase('paused'); } };
    const vis = () => { if (document.visibilityState !== 'visible') pause(); };
    document.addEventListener('visibilitychange', vis); window.addEventListener('blur', pause);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (phaseRef.current === 'paused') setPhase('resume'); else pause(); }
      if ((e.key === 'r' || e.key === 'R') && phaseRef.current === 'paused') onRestart();
    };
    window.addEventListener('keydown', key);
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('blur', pause); window.removeEventListener('keydown', key); };
  }, []);

  // Android Back while flying = pause. The Arcade screen owns the one Back guard and asks us first.
  useEffect(() => {
    if (!registerPause) return;
    registerPause(() => {
      const p = phaseRef.current;
      if (p === 'run' || p === 'ready' || p === 'resume' || p === 'tutorial') { input.current.release(); setPhase('paused'); return true; }
      return false;
    });
    return () => registerPause(null);
  }, []);

  // music
  useEffect(() => { battleMusic(true, MUSIC[meta.cup]); return () => { battleMusic(false); }; }, []);

  const startFromTutorial = () => { markArcadeSeen(meta.id); unlockAudio(); arcadeSfx.tap(); setPhase('ready'); };
  const score = hud ? Math.round(hud.score * mult) : 0;
  const nextMedal = score < MEDALS.bronze ? MEDALS.bronze : score < MEDALS.silver ? MEDALS.silver : MEDALS.gold;
  const medalPct = Math.min(1, score / nextMedal);
  const isDash = meta.id === 'windward-dash';
  const ord = (n: number) => ['1st', '2nd', '3rd', '4th'][n - 1] ?? `${n}th`;

  return (
    <div className={`arc-shell${dyslexia ? ' arc-dys' : ''}`}>
      <div className="arc-hud" aria-hidden="true">
        <button className="arc-pause" onClick={() => { arcadeSfx.tap(); input.current.release(); setPhase('paused'); }} aria-label="Pause"><span /><span /></button>
        <div className="arc-score">
          <b>{score}</b>
          <div className="arc-medalbar"><i style={{ width: `${medalPct * 100}%` }} /></div>
        </div>
        <div className="arc-tokens" title="Second Wind">
          {Array.from({ length: Math.max(tokens, hud?.tokens ?? 0) }, (_, i) => <span key={i} className={i < (hud?.tokens ?? tokens) ? 'on' : ''}>✦</span>)}
        </div>
      </div>
      {isDash && hud?.racers && (
        <div className="arc-race" aria-hidden="true">
          <div className="arc-track">
            {hud.racers.map((r, i) => (
              <span key={i} className={`arc-racer${r.me ? ' me' : ''}`} style={{ left: `${r.progress * 100}%` }}>
                {r.face ? <img src={r.face} alt="" /> : <em>YOU</em>}
              </span>
            ))}
          </div>
          <b className="arc-place">{ord(hud.place ?? 1)}</b>
        </div>
      )}
      {!isDash && hud && <div className="arc-combo" aria-hidden="true">{hud.combo > 0 ? <>combo <b>{hud.combo}</b></> : <>&nbsp;</>}</div>}

      <div className="arc-stage" ref={stageRef} role="application" aria-label={`${meta.name}. ${meta.tutorial}`}>
        <canvas ref={canvasRef} className="arc-canvas" />
        {hud?.line && <div className="arc-bubble">{hud.line}</div>}
        {isDash && hud?.boost && (
          <button className={`arc-boost${hud.boost.charges > 0 ? ' ready' : ''}${hud.boost.active ? ' active' : ''}`}
            onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); input.current.pressBoost(); }}
            aria-label={`Boost, ${hud.boost.charges} ready`}>
            <span className="arc-boost-fill" style={{ height: `${Math.min(1, hud.boost.meter) * 100}%` }} />
            <b>BOOST</b>
            <span className="arc-boost-pips">{Array.from({ length: hud.boost.max }, (_, i) => <i key={i} className={i < hud.boost!.charges ? 'on' : ''} />)}</span>
          </button>
        )}
        {(phase === 'ready' || phase === 'resume') && <div className="arc-count">{phase === 'ready' && count <= 1 ? 'Fly!' : count}</div>}
        {phase === 'tutorial' && (
          <div className="arc-tut">
            <div className={`arc-finger ${isDash ? 'hold' : 'tap'}`} aria-hidden="true" />
            <p>{meta.tutorial}</p>
            {affinity && <p className="arc-aff">Affinity: {meta.affinity.perk}</p>}
            <button className="btn primary" onClick={startFromTutorial}>Try it</button>
          </div>
        )}
        {phase === 'paused' && (
          <div className="arc-pausemenu" role="dialog" aria-label="Paused">
            <h3>Paused</h3>
            <button className="btn primary" onClick={() => setPhase('resume')}>Resume</button>
            <button className="btn" onClick={onRestart}>Restart</button>
            <button className="btn" onClick={onHowTo}>How it works</button>
            <button className="btn" onClick={onQuit}>Quit to event</button>
            <p className="small">A run you quit isn’t scored.</p>
          </div>
        )}
      </div>
      {!isDash && <div className="arc-under small" aria-hidden="true">Tap anywhere as a beak crosses its star{assist ? ' · Assist on' : ''}</div>}
      {isDash && <div className="arc-under small" aria-hidden="true">Hold anywhere to climb · let go to glide{assist ? ' · Assist on' : ''}</div>}
      <div className="sr-only" aria-live="polite">{announce}</div>
    </div>
  );
}
