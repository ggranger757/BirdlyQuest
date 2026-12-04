import { Component, ReactNode, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { NavCtx, Nav, Route, Tab, consumeBackGuard } from './nav';
import { useGame, isReady, getState, setState, hungryCount, tickFeeder , welcomeBack } from '../app/store';
import { Icon, Toast } from './components';
import { Boot, Onboarding } from './screens/Onboarding';
import { Explore } from './screens/Explore';
import { Dex } from './screens/Dex';
import { HabitatTab, YouTab, BadgesScreen, ChallengesScreen, YearScreen } from './screens/Tabs';
import { Viewfinder } from './screens/Viewfinder';
import { CatchFlow } from './screens/Catch';
import { SpeciesCard } from './screens/SpeciesCard';
import { Spread } from './screens/Spread';
import { Sketch } from './screens/Sketch';
import { Settings, Debug, Lab } from './screens/Settings';
import { sfx } from '../app/audio';
import { challengeProgress } from '../core/challenges';
import { BadgePopup } from './BadgePopup';

const TABS: { id: Tab | 'camera'; label: string; icon: string }[] = [
  { id: 'explore', label: 'Explore', icon: 'map' }, { id: 'dex', label: 'BirdDex', icon: 'journal' },
  { id: 'camera', label: 'Snap', icon: 'photo' },
  { id: 'aviary', label: 'Aviary', icon: 'habitat' }, { id: 'you', label: 'Trainer', icon: 'you' },
];

function renderRoute(r: Route) {
  switch (r.name) {
    case 'species': return <SpeciesCard id={r.id} sightingId={r.sightingId} />;
    case 'spread': return <Spread sightingId={r.sightingId} />;
    case 'viewfinder': return <Viewfinder />;
    case 'catch': return <CatchFlow job={r.job} />;
    case 'sketch': return <Sketch />;
    case 'quicklog': return <QuickLog />;
    case 'shop': return <Shop tab={r.tab} />;
    case 'badges': return <BadgesScreen />;
    case 'challenges': return <ChallengesScreen />;
    case 'settings': return <Settings />;
    case 'year': return <YearScreen />;
    case 'lab': return <Lab />;
    case 'debug': return <Debug />;
    case 'trials': return <Trials wild={r.wild} duel={r.duel} foe={r.foe} />;
    case 'duel': return <Duel code={r.code} tab={r.tab} />;
    case 'leaderboard': return <Leaderboard />;
    case 'arcade': return <Suspense fallback={<div className="overlay" aria-busy="true" />}><Arcade game={r.game} cup={r.cup} /></Suspense>;
  }
}

function hasClaimable() {
  const st = getState(); const now = new Date();
  const slots = [...st.challenges.daily, st.challenges.weekly, st.challenges.seasonal].filter(Boolean) as typeof st.challenges.daily;
  return slots.some((s) => !s.claimed && challengeProgress(st, s, now).done);
}

const THEME_BAR: Record<string, string> = { neon: '#0A0C0F', dusk: '#0E0B22', ember: '#150906', field: '#EADCBC' };

import { Tutorial, TOUR_VERSION } from './Tutorial';
import { QuickLog } from './screens/QuickLog';
import { MerlinTip } from './MerlinTip';
import { Shop } from './screens/Shop';
import { Trials } from './screens/Trials';
import { Duel } from './screens/Duel';
import { Leaderboard } from './screens/Leaderboard';
// The Flight Circuit loads on first open, so the main bundle doesn't grow
const Arcade = lazy(() => import('./arcade/Arcade').then((m) => ({ default: m.Arcade })).catch((e) => recoverStale(e)));

// v1.60: after an update, a page still running the old version can ask for a code file the new version no longer has.
// Reload once onto the new version instead of falling over (a 30-second guard stops reload loops when truly offline).
const STALE = /dynamically imported module|Importing a module script failed|Loading chunk|error loading dynamically|Failed to fetch/i;
export function isStale(e: unknown) { return STALE.test(String((e as Error)?.message ?? e)); }
function recoverStale(e: unknown): never {
  try {
    const last = Number(sessionStorage.getItem('bq-stale-reload') ?? 0);
    if (isStale(e) && Date.now() - last > 30_000) { sessionStorage.setItem('bq-stale-reload', String(Date.now())); location.reload(); }
  } catch { /* storage blocked: fall through to the boundary */ }
  throw e;
}
import { startOnlineSync } from '../app/online';
import { ChallengePrompt } from './ChallengePrompt';

export function App() {
  const ready = useGame(() => isReady());
  const onboarded = useGame((s) => s.onboarded);
  const tourOn = useGame((s) => !!s.tourOn);
  const dys = useGame((s) => s.settings.dyslexiaFont);
  const theme = useGame((s) => ((s.settings.theme as string) === 'forest' ? 'ember' : s.settings.theme) ?? 'neon');
  const motion = useGame((s) => s.settings.motion);
  useGame((s) => s.challenges); useGame((s) => s.sightings.length);
  const [booted, setBooted] = useState(false);
  // Merlin's full tour runs once for everyone (new players after onboarding, and existing players once when it's updated)
  const tourSeen = useGame((s) => s.tourSeen ?? 0);
  useEffect(() => { if (ready && onboarded && !tourOn && tourSeen < TOUR_VERSION) { const t = setTimeout(() => setState((s) => ({ ...s, tourOn: true })), 900); return () => clearTimeout(t); } }, [ready, onboarded, tourSeen]);
  const [tab, setTabState] = useState<Tab>(() => {
    const h = location.hash.slice(2) as Tab;
    return (['explore', 'dex', 'aviary', 'you'] as Tab[]).includes(h) ? h : 'explore';
  });
  const [stack, setStack] = useState<Route[]>(() => {
    if (location.hash === '#/lab') return [{ name: 'lab' }];
    // QA deep link: #/arcade or #/arcade/windward-dash (still gated by the Circuit's own rules)
    const m = location.hash.match(/^#\/arcade(?:\/([a-z-]+))?$/);
    if (m) return [{ name: 'arcade', game: m[1] as any }];
    return [];
  });
  const [toast, setToast] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const stackRef = useRef(stack);
  stackRef.current = stack;

  useEffect(() => {
    document.documentElement.classList.toggle('dyslexia', dys);
    document.documentElement.classList.toggle('motion-reduced', motion === 'reduced');
    document.documentElement.classList.toggle('motion-full', motion === 'full');
    for (const t of ['dusk', 'ember', 'field']) document.documentElement.classList.toggle(`theme-${t}`, theme === t);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_BAR[theme] ?? '#0A0C0F');
  }, [dys, motion, theme]);

  useEffect(() => { const t = setInterval(() => tickFeeder(), 60000); return () => clearInterval(t); }, []);
  useEffect(() => (ready ? startOnlineSync() : undefined), [ready]);
  // friend duels: a duel link (from a QR code) opens the duel once the app is ready
  const duelRef = useRef<string | null>(null);
  useEffect(() => {
    const grab = () => {
      const m = location.hash.match(/^#duel=([A-Za-z0-9_-]+)/);
      if (m) { duelRef.current = m[1]; try { sessionStorage.setItem('bq-duel', m[1]); } catch { /* private mode */ } history.replaceState(null, '', `#/${tab}`); }
    };
    grab();
    window.addEventListener('hashchange', grab);
    return () => window.removeEventListener('hashchange', grab);
  }, []);
  useEffect(() => {
    if (!ready || !onboarded) return;
    let code = duelRef.current; try { code = code ?? sessionStorage.getItem('bq-duel'); } catch { /* */ }
    if (!code) return;
    duelRef.current = null; try { sessionStorage.removeItem('bq-duel'); } catch { /* */ }
    const t = setTimeout(() => { history.pushState({ o: true }, ''); setStack((s) => [...s, { name: 'duel', code: code! }]); }, 300);
    return () => clearTimeout(t);
  });
  // welcome back: Merlin looks after weak birds if you've been away a while
  useEffect(() => {
    if (!ready || !onboarded) return;
    const check = () => { if (document.visibilityState !== 'visible') return; const n = welcomeBack(); if (n) setToast(`Welcome back! Professor Woods fed ${n} hungry bird${n > 1 ? 's' : ''} while you were away.`); };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [ready, onboarded]);

  useEffect(() => {
    const onPop = () => { if (consumeBackGuard(stackRef.current.length)) return; if (stackRef.current.length) setStack((s) => s.slice(0, -1)); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const setTab = useCallback((t: Tab) => { setTabState(t); history.replaceState(null, '', `#/${t}`); }, []);
  const nav: Nav = {
    tab, setTab, stack, highlight, setHighlight,
    open: (r) => { history.pushState({ o: true }, ''); setStack((s) => [...s, r]); },
    replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
    back: () => { if (stackRef.current.length) { sfx.back(); history.back(); } },
    closeAll: () => { const n = stackRef.current.length; setStack([]); if (n) history.go(-n); },
    toast: (t) => setToast(t),
  };

  if (!ready) return <div className="app" aria-busy="true" />;
  if (!booted && !onboarded) return <div className="app"><Boot onDone={() => setBooted(true)} /></div>;
  if (!onboarded) return <div className="app"><Onboarding onFinish={() => setTab('explore')} /></div>;

  return (
    <NavCtx.Provider value={nav}>
      <div className="app">
        <main aria-hidden={stack.length > 0}>
          <ScreenBoundary key={tab} onHome={() => setTab('explore')}>
            {tab === 'explore' && <Explore />}
            {tab === 'dex' && <Dex />}
            {tab === 'aviary' && <HabitatTab />}
            {tab === 'you' && <YouTab />}
          </ScreenBoundary>
        </main>
        <nav className="tabbar" aria-label="Main">
          {TABS.map((t) => t.id === 'camera' ? (
            <button key="cam" className="tab cam" onClick={() => { sfx.select(); nav.open({ name: 'viewfinder' }); }} aria-label="Snap a bird with the camera">
              <span className="cam-btn"><Icon name="photo" size={28} color="var(--accent-ink)" /></span>
            </button>
          ) : (
            <button key={t.id} className="tab" aria-current={tab === t.id ? 'page' : undefined} onClick={() => { sfx.move(); setTab(t.id as Tab); }}>
              <Icon name={t.icon} size={24} filled={tab === t.id} />{t.label}
              {t.id === 'you' && hasClaimable() && <span className="dot" aria-label="Quest ready to claim" />}
              {t.id === 'aviary' && hungryCount() > 0 && <span className="dot" aria-label="A bird is hungry" />}
            </button>
          ))}
        </nav>
        {stack.map((r, i) => <div key={i} style={{ display: 'contents' }} aria-hidden={i < stack.length - 1}><ScreenBoundary overlay onHome={() => nav.closeAll()}>{renderRoute(r)}</ScreenBoundary></div>)}
        <BadgePopup blocked={stack.some((r) => r.name === 'catch')} />
        {toast && <Toast text={toast} onDone={() => setToast(null)} />}
        {tourOn && stack.length === 0 && <Tutorial setTab={setTab} onDone={() => setTab('explore')} />}
        {!tourOn && stack.length === 0 && !toast && <MerlinTip id={tab} />}
        {!tourOn && stack.length === 0 && <ChallengePrompt />}
      </div>
      <p className="desk-note"><b>BIRDLYQUEST</b> is built for phones. Open this page on your phone and add it to your home screen to play.</p>
    </NavCtx.Provider>
  );
}

/** v1.60: a crash in one screen keeps the rest of the app (and the tab bar) working. */
export class ScreenBoundary extends Component<{ children: ReactNode; onHome: () => void; overlay?: boolean }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { if (isStale(err)) { try { recoverStale(err); } catch { /* shown below */ } } console.error('[screen]', err); }
  render() {
    if (!this.state.err) return this.props.children;
    const box = (
      <div className="screen" role="alert" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
        <h2>This page hit a snag.</h2>
        <p className="small">Your birds and progress are safe. {isStale(this.state.err) ? 'A new version of BirdlyQuest arrived; reload to switch to it.' : 'Go back and try again, or reload.'}</p>
        <pre className="small muted" style={{ whiteSpace: 'pre-wrap' }}>{String(this.state.err.message).slice(0, 300)}</pre>
        <button className="btn primary big block" onClick={() => location.reload()}>Reload</button>
        <button className="btn ghost block" onClick={() => { this.setState({ err: null }); this.props.onHome(); }}>Back</button>
      </div>
    );
    return this.props.overlay ? <div className="overlay">{box}</div> : box;
  }
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { if (isStale(err)) { try { recoverStale(err); } catch { /* shown below */ } } }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="app"><div className="screen" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
        <h2>BirdlyQuest tripped over a branch.</h2>
        <p className="small">Your BirdDex is safe — it is saved on this phone after every discovery. Reload to carry on.</p>
        <pre className="small muted" style={{ whiteSpace: 'pre-wrap' }}>{String(this.state.err.message).slice(0, 300)}</pre>
        <button className="btn primary big block" onClick={() => location.reload()}>Reload</button>
      </div></div>
    );
  }
}
