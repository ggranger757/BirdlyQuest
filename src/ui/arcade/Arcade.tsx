// The Flight Circuit (v1.56): hub → event detail → VS card → play → results. One route, an internal phase machine.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import './arcade.css';
import type { ArcadeBird, CupId, Difficulty, GameId, GameMeta, RunResult } from '../../core/arcade/types';
import { CUPS, CUP_BY_ID, rivalScore } from '../../core/arcade/cups';
import { GAME_BY_ID, gamesIn, isGameId, sceneFor } from '../../core/arcade/games';
import { MEDAL_NAME, STAT_LABEL, nextMedal, DIFF_MULT } from '../../core/arcade/scoring';
import { hashStr } from '../../core/arcade/rng';
import { SCENES } from '../../render/diorama';
import { speciesById } from '../../data/provider';
import { rankFor, trainerLevel, dayKey } from '../../core/xp';
import { useGame } from '../../app/store';
import { arcadeSfx, sfx, haptic } from '../../app/audio';
import {
  arcadeOf, birdTokens, circuitTeam, cupStars, eventOpen, featuredGame, hasAffinity, markArcadeWelcomed,
  recordArcadeRun, rivalOfDay, setArcadeAssist, LOANER_ID, type ArcadeReward,
} from '../../app/arcade';
import { pushBackGuard, useNav } from '../nav';
import { Sheet, Sprite, TopBar } from '../components';
import { FeatherChip, Segmented } from '../kit';
import { Professor } from '../Characters';
import { GameShell } from './GameShell';
import { loadScene } from './parallax';

type Phase =
  | { kind: 'hub' }
  | { kind: 'detail'; game: GameId }
  | { kind: 'vs'; game: GameId }
  | { kind: 'play'; game: GameId; seed: number; run: number }
  | { kind: 'result'; game: GameId; result: RunResult; reward: ArcadeReward; seed: number };

const DIFFS: { id: Difficulty; label: string; promise: string }[] = [
  { id: 'rookie', label: 'Rookie', promise: 'Gentle timing, fewer obstacles.' },
  { id: 'pro', label: 'Pro', promise: 'The intended flight. Score ×1.08.' },
  { id: 'champion', label: 'Champion', promise: 'Tight windows, full speed. Score ×1.16.' },
];
const QUIPS: Record<'best' | 0 | 1 | 2 | 3, string[]> = {
  best: ['New best! The flock is talking about it.', 'That’s your new mark. Someone’s been practising.', 'The scoreboard just flinched.'],
  3: ['Gold! The host is taking notes.', 'That’s championship form.', 'The birds are impressed. Birds are hard to impress.'],
  2: ['Silver, and a very good one.', 'Close to gold. The next run is the one.', 'The host nods. That’s practically a standing ovation.'],
  1: ['Bronze! A foothold.', 'You’re on the board. Now build.', 'A medal is a medal. Wear it.'],
  0: ['Run complete. The course is still there.', 'Every champion started with a run like that.', 'One more? The birds are warmed up.'],
};
const STAR = ['', '★', '★★', '★★★'];
const NO_BESTS = {} as Record<string, { score: number } | undefined>;

/** A scene thumbnail: its own parallax layers stacked as backgrounds (front first). */
export function SceneThumb({ scene, className, style, children }: { scene: string; className?: string; style?: CSSProperties; children?: React.ReactNode }) {
  const def = SCENES[scene] ?? SCENES.valley;
  const layers = Array.from({ length: def.layers }, (_, i) => `url(bg/${def.id}/${def.layers - 1 - i}.png)`).join(', ');
  return <div className={`arc-thumb ${className ?? ''}`} style={{ backgroundImage: layers, ...style }}>{children}</div>;
}

function Face({ cup, size = 40 }: { cup: CupId; size?: number }) {
  const h = CUP_BY_ID[cup].host;
  return h.face ? <img className="arc-face" src={h.face} alt="" width={size} height={size} /> : <span className="arc-face prof" style={{ width: size, height: size }}><Professor height={size} /></span>;
}

function Medal({ stars, rainbow, size = 'md' }: { stars: number; rainbow?: boolean; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`arc-medal ${size} m${stars}${rainbow ? ' rainbow' : ''}`} aria-label={`${MEDAL_NAME[stars as 0]}${rainbow ? ', rainbow feather' : ''}`}>
      {[1, 2, 3].map((i) => <i key={i} className={i <= stars ? 'on' : ''}>★</i>)}
      {rainbow && <b className="arc-rb" aria-hidden>✦</b>}
    </span>
  );
}

function BirdIcon({ speciesId, parts, scale = 2, mode = 'idle' }: { speciesId: string; parts?: number[]; scale?: number; mode?: 'idle' | 'fly' }) {
  const sp = speciesById(speciesId) ?? speciesById('houspa')!;
  return <Sprite species={sp} parts={parts} scale={scale} mode={mode} />;
}

export function Arcade({ game, cup }: { game?: GameId; cup?: CupId }) {
  const nav = useNav();
  const st = useGame((s) => s);
  const a = arcadeOf(st);
  const level = trainerLevel(st.xp).level;
  const team = useMemo(() => circuitTeam(st), [st.sightings, st.partner, st.xp]);
  const [selCup, setSelCup] = useState<CupId>(cup ?? (game && isGameId(game) ? GAME_BY_ID[game].cup : 'gale'));
  const [phase, setPhase] = useState<Phase>(() => (game && isGameId(game) && eventOpen(game, level) ? { kind: 'detail', game } : { kind: 'hub' }));
  const [diff, setDiff] = useState<Difficulty>('rookie');
  const [birdId, setBirdId] = useState<string | null>(null);
  const [rules, setRules] = useState(false);
  const [how, setHow] = useState<GameId | null>(null);
  const [welcome, setWelcome] = useState(!a.welcomed);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => { if (game && isGameId(game) && !eventOpen(game, level)) setToast(`${GAME_BY_ID[game].name} is still in training. Try Windward Dash or Skyring!`); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);

  // Back: from any inner screen return to the hub; from the hub, leave the Circuit.
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const guard = useRef<null | (() => void)>(null);
  const inner = phase.kind !== 'hub';
  const pauseGame = useRef<(() => boolean) | null>(null);
  const arm = () => {
    guard.current = pushBackGuard(nav.stack.length, () => {
      guard.current = null;
      // Back while flying pauses the run (and stays on guard); otherwise it returns to the hub
      if (phaseRef.current.kind === 'play' && pauseGame.current?.()) { arm(); return; }
      setPhase({ kind: 'hub' });
    });
  };
  useEffect(() => { if (inner && !guard.current) arm(); }, [inner]);
  useEffect(() => () => { guard.current?.(); }, []);
  const toHub = () => { sfx.back(); if (guard.current) history.back(); else setPhase({ kind: 'hub' }); };

  const pickBird = (id: GameId): ArcadeBird => {
    const m = GAME_BY_ID[id];
    const chosen = team.find((b) => b.id === birdId);
    if (chosen) return chosen;
    return [...team].sort((x, y) => (hasAffinity(y, id) ? 1 : 0) - (hasAffinity(x, id) ? 1 : 0) || y.stats[m.stat] - x.stats[m.stat])[0];
  };
  const open = (id: GameId) => {
    if (!eventOpen(id, level)) { sfx.error(); setToast(`${GAME_BY_ID[id].name} arrives in a later update.`); return; }
    sfx.select(); setBirdId(null); setPhase({ kind: 'detail', game: id });
    const b = a.bests[id]; if (b) setDiff(b.difficulty);
  };
  const takeFlight = (id: GameId, seed?: number) => {
    sfx.select(); haptic(10);
    const s = seed ?? hashStr(`${id}|${Date.now()}|${a.runs}`);
    setPhase({ kind: 'vs', game: id });
    loadScene(sceneFor(GAME_BY_ID[id], diff)); // decode while the VS card shows
    pendingSeed.current = s;
  };
  const pendingSeed = useRef(0);
  const runN = useRef(0);
  const play = (id: GameId, seed: number) => { runN.current++; setPhase({ kind: 'play', game: id, seed, run: runN.current }); };

  // ─── screens ───
  if (phase.kind === 'play') {
    const m = GAME_BY_ID[phase.game];
    const bird = pickBird(phase.game);
    return (
      <div className="overlay arc-wrap">
        <GameShell key={phase.run} meta={m} difficulty={diff} bird={bird} seed={phase.seed} assist={a.assists} tutorial={!a.seen.includes(m.id)}
          onEnd={(r) => {
            const reward = recordArcadeRun(r);
            setTimeout(() => setPhase({ kind: 'result', game: m.id, result: r, reward, seed: phase.seed }), 350);
          }}
          onQuit={() => setPhase({ kind: 'detail', game: m.id })}
          onRestart={() => play(m.id, phase.seed)}
          onHowTo={() => setHow(m.id)} registerPause={(fn) => { pauseGame.current = fn; }} />
        {how && <HowSheet meta={GAME_BY_ID[how]} onClose={() => setHow(null)} />}
      </div>
    );
  }
  if (phase.kind === 'vs') return <div className="overlay arc-wrap"><VsCard meta={GAME_BY_ID[phase.game]} bird={pickBird(phase.game)} diff={diff} onDone={() => play(phase.game, pendingSeed.current)} /></div>;
  if (phase.kind === 'result') {
    return <Result phase={phase} bird={pickBird(phase.game)} diff={diff}
      onRetry={() => { arcadeSfx.tap(); play(phase.game, phase.seed); }}
      onNew={() => { arcadeSfx.tap(); play(phase.game, hashStr(`${phase.game}|${Date.now()}`)); }}
      onNext={(id) => open(id)} onHub={toHub} onDetail={() => setPhase({ kind: 'detail', game: phase.game })} />;
  }
  if (phase.kind === 'detail') {
    const m = GAME_BY_ID[phase.game];
    return (
      <div className="overlay arc-wrap">
        <TopBar title={m.name} onBack={toHub} right={<FeatherChip label={false} />} />
        <Detail meta={m} team={team} bird={pickBird(m.id)} setBird={setBirdId} diff={diff} setDiff={setDiff} level={level}
          assist={a.assists} onAssist={setArcadeAssist} onFly={() => takeFlight(m.id)} onHow={() => setHow(m.id)} />
        {how && <HowSheet meta={GAME_BY_ID[how]} onClose={() => setHow(null)} />}
      </div>
    );
  }

  // ─── hub ───
  const totals = { stars: Object.values(a.bests).reduce((n, b) => n + (b?.stars ?? 0), 0), trophies: Object.values(a.cups).filter((c) => c?.trophy).length };
  const feat = GAME_BY_ID[featuredGame()];
  const today = dayKey(new Date());
  const rod = rivalOfDay(today, level);
  const ace = team[0];
  const rank = rankFor(st.xp);
  const sc = CUP_BY_ID[selCup];
  return (
    <div className="overlay arc-wrap">
      <TopBar title="Flight Circuit" onBack={nav.back} right={<FeatherChip />} />
      <div className="screen arc-hub">
        <section className="arc-card arc-me">
          <div className="arc-me-bird">{ace && <BirdIcon speciesId={ace.speciesId} parts={ace.parts} scale={2} />}</div>
          <div className="arc-me-txt">
            <b>{st.trainerName || 'Trainer'}</b>
            <span className="small">{rank.name} · Lv{level}</span>
          </div>
          <div className="arc-me-stats">
            <span><b>★ {totals.stars}</b>/60</span>
            <span><b>🏆 {totals.trophies}</b>/5</span>
          </div>
        </section>

        <SceneThumb scene={feat.scene} className="arc-featured">
          <div className="arc-feat-shade" />
          <span className="arc-ribbon">TODAY · 2× STAR COINS</span>
          <div className="arc-feat-body">
            <Face cup={feat.cup} size={44} />
            <div>
              <small>{CUP_BY_ID[feat.cup].name}</small>
              <h2>{feat.name}</h2>
              <p>{feat.tagline}</p>
              {a.bests[feat.id] && <p className="small">Your best {a.bests[feat.id]!.score} <Medal stars={a.bests[feat.id]!.stars} size="sm" /></p>}
            </div>
          </div>
          <button className="btn primary arc-feat-go" onClick={() => open(feat.id)}>Take Flight</button>
        </SceneThumb>

        <div className="arc-cups" role="tablist" aria-label="Cups">
          {CUPS.map((c) => {
            const stars = cupStars(st, c.id), done = gamesIn(c.id).filter((g) => g.playable).length;
            return (
              <button key={c.id} role="tab" aria-selected={selCup === c.id} className={`arc-cup${selCup === c.id ? ' on' : ''}`}
                style={{ '--cup': c.accent } as CSSProperties} onClick={() => { sfx.tap(); setSelCup(c.id); }}>
                <Face cup={c.id} size={32} />
                <b>{c.name.replace(' Cup', '')}</b>
                <span className="small">{done ? `★ ${stars}/12` : `Lv${c.level}`}</span>
                {a.cups[c.id]?.trophy && <i className="arc-cup-trophy" aria-label="Trophy won">🏆</i>}
              </button>
            );
          })}
        </div>

        <section className="arc-card arc-cupinfo" style={{ '--cup': sc.accent } as CSSProperties}>
          <div className="arc-host"><Face cup={sc.id} size={48} /><div><b>{sc.host.name}</b><span className="small">{sc.host.title}</span><p>“{sc.intro}”</p></div></div>
          <div className="small muted">{sc.fantasy} Trophy at 8 stars, crown at 12: the <b>{sc.trophy}</b>.</div>
        </section>

        <div className="arc-grid">
          {gamesIn(selCup).map((m) => <EventCard key={m.id} meta={m} best={a.bests[m.id]} open={eventOpen(m.id, level)} featured={m.id === feat.id} onClick={() => open(m.id)} />)}
        </div>

        <Board cup={selCup} level={level} />

        <section className="arc-card arc-rod">
          <img className="arc-face" src={rod.rival.face} alt="" width={40} height={40} />
          <div>
            <small>Rival of the Day</small>
            <b>Beat {rod.rival.name}’s {rod.score} in {GAME_BY_ID[rod.game].name}</b>
            <span className="small">{a.rivalClaimed === today ? 'Bonus collected today ✓' : '+15 Feather Coins, once today'}</span>
          </div>
          <button className="btn small" onClick={() => open(rod.game)}>Go</button>
        </section>

        <button className="btn arc-rules-btn" onClick={() => { sfx.tap(); setRules(true); }}>How the Circuit works</button>
      </div>
      {rules && <RulesSheet onClose={() => setRules(false)} />}
      {welcome && <WelcomeSheet onClose={() => { markArcadeWelcomed(); setWelcome(false); }} />}
      {toast && <div className="toast arc-toast" role="status">{toast}</div>}
    </div>
  );
}

function EventCard({ meta, best, open, featured, onClick }: { meta: GameMeta; best?: { score: number; stars: number; rainbow: boolean }; open: boolean; featured: boolean; onClick: () => void }) {
  return (
    <button className={`arc-event${open ? '' : ' training'}`} onClick={onClick} aria-label={`${meta.name}${open ? '' : ', in training'}`}>
      <SceneThumb scene={meta.scene} className="arc-event-art">
        {featured && <span className="arc-tag">2×</span>}
        {!open && <span className="arc-soon">In training</span>}
      </SceneThumb>
      <div className="arc-event-body">
        <b>{meta.name}</b>
        {open ? <span className="arc-event-row"><Medal stars={best?.stars ?? 0} rainbow={best?.rainbow} size="sm" /><span className="small">{best ? best.score : 'Play'}</span></span>
          : <span className="small muted">Coming soon</span>}
      </div>
    </button>
  );
}

function Board({ cup, level }: { cup: CupId; level: number }) {
  const bests = useGame((s) => s.arcade?.bests) ?? NO_BESTS;
  const name = useGame((s) => s.trainerName || 'You');
  const c = CUP_BY_ID[cup];
  const events = gamesIn(cup).filter((m) => m.playable);
  if (!events.length) return (
    <section className="arc-card arc-board"><div className="section-title"><span>Circuit Board</span></div><p className="small muted">The {c.name} opens in a later update. {c.host.name} is still painting the lines.</p></section>
  );
  const me = events.reduce((n, m) => n + (bests[m.id]?.score ?? 0), 0);
  const rows = [
    { id: 'me', name, face: null as string | null, bird: '', score: me, me: true },
    ...c.rivals.map((r) => ({ id: r.id, name: r.name, face: r.face, bird: speciesById(r.bird)?.common ?? '', score: events.reduce((n, m) => n + rivalScore(cup, r.id, level, m.id), 0), me: false })),
  ].sort((x, y) => y.score - x.score);
  return (
    <section className="arc-card arc-board">
      <div className="section-title"><span>Circuit Board</span><span className="small">{events.map((m) => m.name).join(' + ')}</span></div>
      <ol>
        {rows.map((r, i) => (
          <li key={r.id} className={r.me ? 'me' : ''}>
            <span className="arc-rank">{i + 1}</span>
            {r.face ? <img className="arc-face" src={r.face} alt="" width={28} height={28} /> : <span className="arc-face you">YOU</span>}
            <span className="arc-board-name"><b>{r.name}</b>{r.bird && <small>{r.bird}</small>}</span>
            <b className="arc-board-score">{r.score || '–'}</b>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Detail({ meta, team, bird, setBird, diff, setDiff, level, assist, onAssist, onFly, onHow }: {
  meta: GameMeta; team: ArcadeBird[]; bird: ArcadeBird; setBird: (id: string) => void; diff: Difficulty; setDiff: (d: Difficulty) => void;
  level: number; assist: boolean; onAssist: (on: boolean) => void; onFly: () => void; onHow: () => void;
}) {
  const saved = useGame((s) => s.arcade);
  const a = arcadeOf({ arcade: saved } as any);
  const best = a.bests[meta.id];
  const cup = CUP_BY_ID[meta.cup];
  const tokens = birdTokens(bird, meta.stat, assist);
  return (
    <div className="screen arc-detail">
      <SceneThumb scene={sceneFor(meta, diff)} className="arc-hero">
        <div className="arc-feat-shade" />
        <div className="arc-hero-bird"><BirdIcon speciesId={bird.speciesId} parts={bird.parts} scale={3} mode="fly" /></div>
        <div className="arc-hero-txt"><small>{cup.name} · {STAT_LABEL[meta.stat]}</small><h2>{meta.name}</h2><p>{meta.tagline}</p></div>
      </SceneThumb>

      <section className="arc-card arc-host"><Face cup={meta.cup} size={48} /><div><b>{cup.host.name}</b><span className="small">{cup.host.title}</span><p>“{meta.hostLine}”</p></div></section>

      <section className="arc-card arc-how">
        <div className="section-title"><span>How it works</span><button className="btn small" onClick={onHow}>Show me</button></div>
        <ol className="arc-beats">
          <li><i className="arc-ico do">▲</i>{meta.howTo[0]}</li>
          <li><i className="arc-ico avoid">▼</i>{meta.howTo[1]}</li>
          <li><i className="arc-ico big">★</i>{meta.howTo[2]}</li>
        </ol>
      </section>

      <div className="section-title"><span>Your bird</span><span className="small">{STAT_LABEL[meta.stat]} decides your Second Winds</span></div>
      <div className="arc-birds" role="radiogroup" aria-label="Choose a bird">
        {team.slice(0, 12).map((b) => {
          const on = b.id === bird.id, aff = hasAffinity(b, meta.id), tk = birdTokens(b, meta.stat, assist);
          return (
            <button key={b.id} role="radio" aria-checked={on} className={`arc-bird${on ? ' on' : ''}`} onClick={() => { sfx.tap(); setBird(b.id); }}>
              <BirdIcon speciesId={b.speciesId} parts={b.parts} scale={2} />
              <b>{b.name}</b>
              <span className="small">Lv{b.level}{b.id === LOANER_ID ? ' · loaner' : ''}</span>
              <span className="arc-stats">
                {(['song', 'display', 'sky', 'forage'] as const).map((k) => (
                  <span key={k} className={k === meta.stat ? 'main' : ''} title={`${STAT_LABEL[k]} ${b.stats[k]}`}><i style={{ width: `${b.stats[k]}%` }} /><em>{STAT_LABEL[k][0]}</em></span>
                ))}
              </span>
              <span className="arc-bird-tk" aria-label={`${tk} Second Winds`}>{tk ? '✦'.repeat(tk) : '–'}</span>
              {aff && <span className="arc-aff-chip">Affinity</span>}
            </button>
          );
        })}
      </div>
      <p className="small muted arc-note">
        {tokens ? `${bird.name} brings ${tokens} Second Wind${tokens > 1 ? 's' : ''} (✦): each one forgives a slip.` : `${bird.name} brings no Second Winds. A stronger ${STAT_LABEL[meta.stat]} bird forgives more slips.`}
        {hasAffinity(bird, meta.id) && <> Affinity: <b>{meta.affinity.perk}</b>.</>} Birds never raise the top score: skill does.
      </p>

      <div className="section-title"><span>Difficulty</span></div>
      <Segmented label="Difficulty" value={diff} onChange={(d) => { sfx.tap(); setDiff(d); }} options={DIFFS.map((d) => ({ id: d.id, label: d.label }))} />
      <p className="small muted arc-note">{DIFFS.find((d) => d.id === diff)!.promise}</p>
      <p className="small arc-note arc-ramp"><b>Course level {level}.</b> {level >= 50 ? 'The fastest, tightest course there is.' : 'Courses get faster and tighter as your trainer level rises.'}</p>

      <section className="arc-card arc-records">
        <div><small>Your best</small><b>{best ? best.score : '–'}</b>{best && <Medal stars={best.stars} rainbow={best.rainbow} size="sm" />}</div>
        <div><small>Rainbow feather</small><span className="small">{meta.rainbow}</span></div>
        <div className="arc-rivals">{cup.rivals.map((r) => <span key={r.id}><img className="arc-face" src={r.face} alt="" width={22} height={22} />{rivalScore(meta.cup, r.id, level, meta.id)}</span>)}</div>
      </section>

      <label className="arc-assist">
        <input type="checkbox" checked={assist} onChange={(e) => onAssist(e.target.checked)} />
        <span><b>Assist mode</b><br /><span className="small">Wider timing, smaller bumps, one extra Second Wind. Medals and coins still count.</span></span>
      </label>

      <div className="arc-fly-bar">
        <button className="btn primary arc-fly" onClick={onFly}>Take Flight</button>
      </div>
    </div>
  );
}

function VsCard({ meta, bird, diff, onDone }: { meta: GameMeta; bird: ArcadeBird; diff: Difficulty; onDone: () => void }) {
  const cup = CUP_BY_ID[meta.cup];
  const name = useGame((s) => s.trainerName || 'You');
  const done = useRef(false);
  const finish = () => { if (done.current) return; done.current = true; onDone(); };
  useEffect(() => { arcadeSfx.count(true); const t = setTimeout(finish, 1500); return () => clearTimeout(t); }, []);
  return (
    <button className="arc-vs" onClick={finish} aria-label="Skip">
      <div className="arc-vs-side me">
        <BirdIcon speciesId={bird.speciesId} parts={bird.parts} scale={3} mode="fly" />
        <b>{name}</b><span className="small">{bird.name}</span>
      </div>
      <div className="arc-vs-mid">VS</div>
      <div className="arc-vs-side foe">
        <Face cup={meta.cup} size={64} />
        <b>{cup.host.name}</b><span className="small">{speciesById(cup.host.bird)?.common}</span>
      </div>
      <p className="arc-vs-line">“{cup.host.pre}”</p>
      <p className="small arc-vs-diff">{meta.name} · {DIFFS.find((d) => d.id === diff)!.label}</p>
    </button>
  );
}

function Result({ phase, bird, diff, onRetry, onNew, onNext, onHub, onDetail }: {
  phase: Extract<Phase, { kind: 'result' }>; bird: ArcadeBird; diff: Difficulty;
  onRetry: () => void; onNew: () => void; onNext: (id: GameId) => void; onHub: () => void; onDetail: () => void;
}) {
  const { result: r, reward: w } = phase;
  const meta = GAME_BY_ID[r.gameId];
  const cup = CUP_BY_ID[meta.cup];
  const reduced = useGame((s) => s.settings.motion === 'reduced');
  const [details, setDetails] = useState(false);
  const [shown, setShown] = useState(0);
  const retryRef = useRef<HTMLButtonElement>(null);
  const won = meta.id === 'windward-dash' ? r.place === 1 : r.stars >= 2;
  const quip = (w.newBest && w.prevBest > 0 ? QUIPS.best : QUIPS[r.stars])[r.seed % 3];
  const next = nextMedal(r.score);
  const nextEvent = useMemo(() => { const open = gamesInOrder().filter((m) => m.playable && m.id !== meta.id); return open[0]?.id ?? null; }, [meta.id]);
  const sp = speciesById(bird.speciesId);

  useEffect(() => {
    retryRef.current?.focus();
    const t = setTimeout(() => { arcadeSfx.stamp(); haptic(40); if (w.newBest && w.prevBest > 0) sfx.levelUp(); }, reduced ? 0 : 220);
    // count the coins up with a tick (not a casino)
    if (!w.coins) return () => clearTimeout(t);
    let n = 0;
    const iv = setInterval(() => { n = Math.min(w.coins, n + Math.max(1, Math.ceil(w.coins / 18))); setShown(n); arcadeSfx.tick(); if (n >= w.coins) clearInterval(iv); }, 45);
    return () => { clearTimeout(t); clearInterval(iv); };
  }, []);

  return (
    <div className="overlay arc-wrap">
      <TopBar title={meta.name} onBack={onHub} />
      <div className="screen arc-result">
        <div className={`arc-stamp m${r.stars}${reduced ? ' still' : ''}${w.starsGained ? ' big' : ''}`}>
          <Medal stars={r.stars} rainbow={w.rainbowNew || (r.rainbow && r.score >= 700)} size="lg" />
          <b>{r.stars ? `${MEDAL_NAME[r.stars]}!` : 'No medal yet'}</b>
          {w.newBest && w.prevBest > 0 && <span className="arc-newbest">NEW BEST</span>}
        </div>
        <div className="arc-final"><b>{r.score}</b><span>· {DIFFS.find((d) => d.id === diff)!.label}{r.assisted ? ' · Assisted' : ''}</span></div>
        <p className="arc-quip">{quip}</p>
        {next && <p className="small arc-next">{next.gap} points to {next.name}</p>}

        <section className="arc-card arc-breakdown">
          {r.lines.slice(0, details ? 99 : 4).map((l) => <div key={l.label}><span>{l.label}</span><b>{l.value}</b></div>)}
          <div><span>Difficulty</span><b>×{DIFF_MULT[diff].toFixed(2)}</b></div>
          {details && <div><span>Raw points</span><b>{r.raw} / {r.max}</b></div>}
          <button className="arc-linkbtn" onClick={() => setDetails(!details)}>{details ? 'Fewer details' : 'Details'}</button>
        </section>

        <section className="arc-card arc-rewards">
          <div className="arc-reward-main"><span className="arc-coin">◉</span><b>+{shown}</b> Feather Coins{w.xp ? <> · <b>+{w.xp}</b> XP</> : null}</div>
          <ul className="small">
            {w.starsGained > 0 && <li>{STAR[w.starsGained]} new star{w.starsGained > 1 ? 's' : ''}{w.featured ? ' (2× featured!)' : ''}</li>}
            {w.rainbowNew && <li>✦ Rainbow feather!</li>}
            {w.repeat > 0 && <li>Practice flight: +{w.repeat}</li>}
            {!w.coins && <li>Today’s practice coins for this event are used up. Stars still count.</li>}
            {w.rivalBonus && <li>Beat {w.rivalBonus}, Rival of the Day: +15</li>}
            {w.birdLevel && sp && <li className="arc-lvup"><Sprite species={sp} parts={bird.parts} scale={1} mode="fly" /> {bird.name} grew to Lv{w.birdLevel}!</li>}
            {w.cupTrophy && <li>🏆 {cup.trophy} won!</li>}
            {w.cupCrown && <li>👑 {cup.name} crowned!</li>}
            {w.champion && <li>👑 Circuit Champion!</li>}
          </ul>
        </section>

        <section className="arc-card arc-host"><Face cup={meta.cup} size={44} /><div><b>{cup.host.name}</b><p>“{won ? cup.host.win : cup.host.lose}”</p></div></section>
        <section className="arc-card arc-fact"><span className="arc-fact-ico">{sp && <Sprite species={sp} parts={bird.parts} scale={1} />}</span><p><b>Bird fact</b><br />{meta.fact}</p></section>

        <div className="arc-actions">
          <button ref={retryRef} className="btn primary arc-retry" onClick={onRetry}>Retry</button>
          <div className="arc-actions-row">
            {meta.id === 'windward-dash' && <button className="btn" onClick={onNew}>New course</button>}
            <button className="btn" onClick={onDetail}>Change bird</button>
            {nextEvent && <button className="btn" onClick={() => onNext(nextEvent)}>Next event</button>}
            <button className="btn" onClick={onHub}>Circuit Hub</button>
          </div>
        </div>
      </div>
    </div>
  );
}
const gamesInOrder = () => CUPS.flatMap((c) => gamesIn(c.id));

function HowSheet({ meta, onClose }: { meta: GameMeta; onClose: () => void }) {
  return (
    <Sheet onClose={onClose} label={`How ${meta.name} works`}>
      <h3>{meta.name}</h3>
      <div className={`arc-demo ${meta.engine === 'runner' ? 'hold' : 'tap'}`} aria-hidden><div className="arc-finger" /></div>
      <p>{meta.tutorial}</p>
      <ol className="arc-beats"><li><i className="arc-ico do">▲</i>{meta.howTo[0]}</li><li><i className="arc-ico avoid">▼</i>{meta.howTo[1]}</li><li><i className="arc-ico big">★</i>{meta.howTo[2]}</li></ol>
      <p className="small muted">Rainbow feather: {meta.rainbow}</p>
      <button className="btn primary" onClick={onClose}>Got it</button>
    </Sheet>
  );
}

function RulesSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet onClose={onClose} label="How the Circuit works">
      <h3>How the Circuit works</h3>
      <ul className="arc-rules">
        <li><b>Free to enter.</b> No tickets, no energy. Play as much as you like.</li>
        <li><b>Stars.</b> Bronze at 300, silver at 550, gold at 800. Each star pays once (15 / 30 / 50 coins). A bad run never takes a star away.</li>
        <li><b>Rainbow feather.</b> A flawless run (each event says how) with 700+ points: +25 coins.</li>
        <li><b>Cups.</b> 8 stars wins the trophy, 12 wins the crown.</li>
        <li><b>Practice.</b> Runs that earn nothing new still pay 5 coins, up to 30 per event a day.</li>
        <li><b>Your bird.</b> A strong bird brings Second Winds (✦) that forgive slips. Birds never raise the top score: skill does. Scout the loaner sparrow is always ready.</li>
        <li><b>Growing.</b> Your first gold on an event each day grows that bird a level (3 a day).</li>
        <li><b>It grows with you.</b> Every course gets faster and tighter as your trainer level rises, so gold always takes your best flying.</li>
        <li><b>Featured event.</b> Changes at midnight and pays 2× star coins once a day.</li>
        <li><b>Coming next.</b> Eighteen more events are in training. The first two are open to every trainer now.</li>
      </ul>
      <button className="btn primary" onClick={onClose}>Got it</button>
    </Sheet>
  );
}

function WelcomeSheet({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const pages = [
    'You’ve learned to find birds. Now let’s see what they can do. The Flight Circuit is open: five cups, twenty events, all friendly.',
    'Every event pays stars: bronze, silver, gold. Stars win cup trophies, and a flawless run earns a rainbow feather.',
    'Pick any bird you’ve discovered. Strong birds forgive mistakes, but only skill wins gold, and Scout the loaner sparrow can win anything.',
  ];
  return (
    <Sheet onClose={onClose} label="Welcome to the Flight Circuit">
      <div className="arc-welcome">
        <Professor height={96} mood={i === 2 ? 'delighted' : 'curious'} />
        <div><b>Professor Woods</b><p>{pages[i]}</p></div>
      </div>
      <div className="arc-dots" aria-hidden>{pages.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
      <div className="row">
        <button className="btn" onClick={onClose}>Skip</button>
        <button className="btn primary grow" onClick={() => { sfx.tap(); if (i < 2) setI(i + 1); else onClose(); }}>{i < 2 ? 'Next' : 'Let’s fly'}</button>
      </div>
    </Sheet>
  );
}

