// The Flight Circuit game shell: owns the canvas, the fixed-step loop, pause / resume, the tutorial overlay and the
// HUD. It never owns game rules. The HUD refreshes at most 10 times a second; the canvas never touches React state.
import { useEffect, useRef, useState } from 'react';
import type { ArcadeBird, Difficulty, GameId, GameMeta, HudModel, InputFrame, RunResult, Sim, SimSetup } from '../../core/arcade/types';
import { DIFF_MULT, MEDALS, levelBonus, scoreRun, windowBonus } from '../../core/arcade/scoring';
import { GAMES, GAME_BY_ID, sceneFor } from '../../core/arcade/games';
import { CUP_BY_ID } from '../../core/arcade/cups';
import { VIEW } from '../../core/arcade/engines/runner';
import { REGISTRY } from '../../core/arcade/registry';
import { PERFECT } from '../../core/arcade/sim';
import { makeRng } from '../../core/arcade/rng';
import { arcadeSfx, battleMusic, haptic, unlockAudio } from '../../app/audio';
import { getState, useGame } from '../../app/store';
import { trainerLevel } from '../../core/xp';
import { birdTokens, circuitTeam, hasAffinity, markArcadeSeen } from '../../app/arcade';
import { useReducedMotion } from '../components';
import { ArcadeInput } from './input';
import { loadScene } from './parallax';
import { atlasFor, type DrawEnv } from './kit';
import { DRAWERS } from './drawers';

// v1.62: music per event, not per cup. The owner's seven tracks rotate through the events in cup order, so the four events
// of a cup never share a track; the Gauntlet always gets the grand one. Add more files here to spread them further.
const TRACKS = ['default-1', 'battle-4', 'battle-2', 'default-3', 'battle-6', 'battle-8', 'elven'].map((t) => `music/battle/${t}.mp3`);
const CUP_ORDER = ['hedgerow', 'gale', 'waterside', 'chorus', 'moon', 'crown'];
const ORDERED = GAMES.filter((g) => g.id !== 'champions-gauntlet').sort((a, b) => CUP_ORDER.indexOf(a.cup) - CUP_ORDER.indexOf(b.cup) || a.order - b.order);
export const MUSIC: Record<string, string> = Object.fromEntries([...ORDERED.map((g, i) => [g.id, TRACKS[i % 6]]), ['champions-gauntlet', TRACKS[6]]]);

interface Engine { sim: Sim<any>; draw: (ctx: CanvasRenderingContext2D, dt: number) => void; coach: (st: any, dt: number) => InputFrame }

function makeEngine(meta: GameMeta, setup: SimSetup, bird: ArcadeBird, reduced: boolean): Engine {
  const atlas = atlasFor(bird.speciesId, bird.parts) ?? atlasFor('houspa')!;
  const cup = CUP_BY_ID[meta.cup];
  const partner = getState().partner;
  const team = [partner ? atlasFor(partner.speciesId, partner.parts) : null, atlasFor(cup.host.bird)].map((a) => a ?? atlas);
  // the relay squad: your chosen bird first, then your strongest others (Scout fills any gap)
  const others = circuitTeam(getState()).filter((b) => b.id !== bird.id).sort((a, b) => b.level - a.level);
  const squad = [atlas, ...others.slice(0, 3).map((b) => atlasFor(b.speciesId, b.parts) ?? atlas)];
  const env: DrawEnv = {
    bird: atlas, team, scene: loadScene(sceneFor(meta, setup.difficulty)), reduced, atlas: atlasFor, squad, assist: setup.assist,
    sceneFor: (id) => loadScene(sceneFor(GAME_BY_ID[id as GameId], setup.difficulty)),
  };
  const entry = REGISTRY[meta.id]!;
  const sim = entry.make(setup);
  // the coach: the event's own flawless bot, run alongside you. Its presses are shown, never applied.
  return { sim, draw: DRAWERS[meta.id]!(env, sim), coach: entry.bot(PERFECT, makeRng(setup.seed ^ 0x51ce)) };
}

export const FINGER: Partial<Record<string, 'tap' | 'hold' | 'drag' | 'swipe'>> = {
  'windward-dash': 'hold', 'pigeon-post': 'hold', 'thermal-ladder': 'drag', stoop: 'hold', 'beak-berry': 'drag', murmuration: 'drag', 'hover-sip': 'drag',
  'echo-chase': 'drag', 'night-watch': 'drag', 'courtship-stage': 'swipe', 'sky-joust': 'drag', flycatcher: 'tap', 'aviary-relay': 'tap', 'champions-gauntlet': 'hold',
  'berry-volley': 'drag', 'kingfisher-dive': 'tap', 'glacier-glide': 'tap', 'stork-stack': 'tap', 'feather-pop': 'tap',
};
const UNDER: Partial<Record<string, string>> = {
  'windward-dash': 'Hold anywhere to climb · let go to glide', skyring: 'Tap anywhere as a beak crosses its star',
  'berry-volley': 'Drag left and right · hit with your edge for an angle',
  'kingfisher-dive': 'Tap to dive · aim ahead of the fish', 'glacier-glide': 'Tap left or right (or swipe) to change lanes',
  'stork-stack': 'Tap to drop the stick on the nest', 'feather-pop': 'Tap a group of 2+ matching feathers',
};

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
  const coachRef = useRef<HTMLDivElement>(null);
  const [lastFive, setLastFive] = useState(0);
  const [finish, setFinish] = useState<string | null>(null);
  const engine = useRef<Engine | null>(null);
  const tokens = birdTokens(bird, meta.stat, assist);
  const affinity = hasAffinity(bird, meta.id);
  const courseLevel = trainerLevel(getState().xp).level;
  const mult = DIFF_MULT[difficulty] * levelBonus(courseLevel);

  if (!engine.current) {
    const setup: SimSetup = { difficulty, tuning: meta.tuning[difficulty], seed, tokens, affinity, assist, windowBonus: windowBonus(bird.stats[meta.stat]), level: courseLevel };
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
    let raf = 0, last = performance.now(), acc = 0, runT = 0, hudT = 0, ended = false, halfSaid = false, lastCd = 0, finishTimer = 0;
    // ── the coach: shows a finger where the flawless bot would press, at the moment it would press ──
    // Shown only in Assist mode (v1.59).
    const c = { x: 0.5, y: 0.5, kind: '' as '' | 'tap' | 'hold' | 'drag' | 'swipe', dir: '', life: 0, heldFor: 0, sx: 0, sy: 0, prev: false };
    const coachStep = (h: InputFrame, dt: number) => {
      if (!assist) return;
      if (!Number.isFinite(h.x) || !Number.isFinite(h.y)) h = { ...h, down: false, justDown: false, swipe: null };
      const start = h.justDown || (h.down && !c.prev); c.prev = h.down;
      if (start) { c.kind = 'tap'; c.x = h.x; c.y = h.y; c.sx = h.x; c.sy = h.y; c.heldFor = 0; c.life = 0.55; }
      else if (h.down) {
        c.heldFor += dt; c.life = 0.25; c.x = h.x; c.y = h.y;
        if (Math.hypot(h.x - c.sx, h.y - c.sy) > 0.05) c.kind = 'drag'; else if (c.heldFor > 0.18) c.kind = 'hold';
      } else c.life -= dt;
      if (h.swipe) { c.kind = 'swipe'; c.dir = h.swipe; c.life = 0.6; c.x = h.x; c.y = h.y; }
    };
    const LABEL: Record<string, string> = { tap: 'TAP', hold: 'HOLD', drag: 'DRAG', swipe: 'SWIPE' };
    const ARROW: Record<string, string> = { up: '↑', down: '↓', left: '←', right: '→' };
    const paintCoach = () => {
      const el = coachRef.current; if (!el) return;
      // v1.59: hints belong to Assist mode only; with Assist off the screen stays clean
      const on = assist && phaseRef.current === 'run' && c.life > 0 && c.kind !== '';
      if (!on) { if (el.dataset.on) { el.dataset.on = ''; el.style.display = 'none'; } return; }
      el.dataset.on = '1'; el.style.display = '';
      el.style.left = `${Math.min(0.94, Math.max(0.06, c.x)) * 100}%`; el.style.top = `${Math.min(0.94, Math.max(0.06, c.y)) * 100}%`;
      // in steering events a still finger is still a drag: say DRAG, not HOLD
      const kind = c.kind === 'hold' && FINGER[meta.id] === 'drag' ? 'drag' : c.kind;
      el.className = `arc-coach ${kind}${c.y > 0.8 ? ' low' : ''}`;
      const lbl = el.querySelector('b'); if (lbl) lbl.textContent = kind === 'swipe' ? `SWIPE ${ARROW[c.dir] ?? ''}` : LABEL[kind];
    };
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const e = engine.current!;
      let drawDt = 0;
      if (phaseRef.current === 'run' && !ended) {
        acc += dt * (tutorial && runT < 5 ? 0.75 : 1); // first run: the first five seconds are a little slower
        let steps = 0;
        while (acc >= STEP && steps < 3) {
          const me = inp.snapshot();
          let hint: InputFrame = me; if (assist) { try { hint = e.coach(e.sim.state, STEP); } catch { hint = { ...me, down: false, justDown: false, swipe: null }; } }
          coachStep(hint, STEP);
          e.sim.update(STEP, me); inp.endFrame(); acc -= STEP; steps++; runT += STEP; drawDt += STEP;
        }
        if (steps === 3) acc = 0;
        hudT += dt;
        if (hudT >= 0.1) { hudT = 0; setHud(e.sim.hud()); }
        if (!halfSaid && e.sim.hud().progress >= 0.5) { halfSaid = true; setAnnounce(`Halfway. Score ${Math.round(e.sim.hud().score * mult)}.`); }
        // v1.65 final countdown: the last five seconds of a clocked event tick down big in the middle
        const left = e.sim.hud().timeLeft;
        const cd = left != null && left > 0 && left <= 5 ? Math.ceil(left) : 0;
        if (cd !== lastCd) { lastCd = cd; setLastFive(cd); if (cd) { arcadeSfx.count(cd === 1); haptic(8); } }
        if (e.sim.done()) {
          ended = true;
          const raw = e.sim.result();
          const sc = scoreRun({ raw: raw.raw, max: raw.max, difficulty, level: courseLevel });
          // a proper finish: hold the last frame with TIME! (clocked) or FINISH! for a beat before the results
          setLastFive(0); setFinish(left != null ? 'TIME!' : 'FINISH!'); arcadeSfx.whistle(); haptic([20, 40, 20]);
          setAnnounce(`${left != null ? 'Time' : 'Finished'}! ${sc.score} points.`);
          finishTimer = window.setTimeout(() => {
            setPhase('end');
            onEnd({ ...raw, gameId: meta.id, birdId: bird.id, difficulty, score: sc.score, stars: sc.stars, durationMs: Math.round(runT * 1000), seed, assisted: assist, at: new Date().toISOString() });
          }, reduced ? 700 : 1500);
        }
      } else inp.endFrame();
      paintCoach();
      ctx.fillStyle = '#0d0a16'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      e.draw(ctx, drawDt);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    setHud(engine.current!.sim.hud());
    return () => { cancelAnimationFrame(raf); inp.detach(); window.clearTimeout(finishTimer); };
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
  useEffect(() => { battleMusic(true, MUSIC[meta.id]); return () => { battleMusic(false); }; }, []);

  const startFromTutorial = () => { markArcadeSeen(meta.id); unlockAudio(); arcadeSfx.tap(); setPhase('ready'); };
  const score = hud ? Math.round(hud.score * mult) : 0;
  const nextMedal = score < MEDALS.bronze ? MEDALS.bronze : score < MEDALS.silver ? MEDALS.silver : MEDALS.gold;
  const medalPct = Math.min(1, score / nextMedal);
  const isDash = !!hud?.racers;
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
      {!isDash && hud && <div className="arc-combo" aria-hidden="true">{hud.objective ? <span className="arc-obj">{hud.objective}{hud.combo > 1 ? <> · <b>{hud.combo}</b></> : null}</span> : hud.combo > 0 ? <>combo <b>{hud.combo}</b></> : <>&nbsp;</>}</div>}

      <div className="arc-stage" ref={stageRef} role="application" aria-label={`${meta.name}. ${meta.tutorial}`}>
        <canvas ref={canvasRef} className="arc-canvas" />
        <div ref={coachRef} className="arc-coach" style={{ display: 'none' }} aria-hidden="true"><i /><b /></div>
        {lastFive > 0 && !finish && <div key={lastFive} className="arc-last5" aria-hidden="true">{lastFive}</div>}
        {finish && <div className="arc-finish" aria-hidden="true"><b>{finish}</b></div>}
        {hud?.line && <div className="arc-bubble">{hud.line}</div>}
        {hud?.boost && (
          <button className={`arc-boost${hud.boost.charges > 0 ? ' ready' : ''}${hud.boost.active ? ' active' : ''}`}
            onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); input.current.pressBoost(); }}
            aria-label={`${hud.boost.label ?? 'Boost'}, ${hud.boost.charges} ready`}>
            <span className="arc-boost-fill" style={{ height: `${Math.min(1, hud.boost.meter) * 100}%` }} />
            <b>{hud.boost.label ?? 'BOOST'}</b>
            <span className="arc-boost-pips">{Array.from({ length: hud.boost.max }, (_, i) => <i key={i} className={i < hud.boost!.charges ? 'on' : ''} />)}</span>
          </button>
        )}
        {(phase === 'ready' || phase === 'resume') && <div className="arc-count">{phase === 'ready' && count <= 1 ? 'Fly!' : count}</div>}
        {phase === 'tutorial' && (
          <div className="arc-tut">
            <div className={`arc-finger ${FINGER[meta.id] ?? 'tap'}`} aria-hidden="true" />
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
      <div className="arc-under small" aria-hidden="true">{UNDER[meta.id] ?? meta.howTo[0]}{assist ? ' · Assist on' : ''}</div>
      <div className="sr-only" aria-live="polite">{announce}</div>
    </div>
  );
}
