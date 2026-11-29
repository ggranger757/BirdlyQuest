// Online play (v1.53): going online, other birders' cards, and the Online tab of the Duels screen.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNav } from './nav';
import { useGame, setOnline } from '../app/store';
import {
  goOnline, checkName, syncNow, leaveOnline, findPlayers, getFriends, getInbox, addFriend, removeFriend, reportPlayer,
  OnlineError, type OnlinePlayer, type InboxItem,
} from '../app/online';
import { decodeDuel } from '../core/duel';
import { LENSES } from '../core/lenses';
import { RIVALS } from '../core/trials';
import { getRegion, regionLabel } from '../data/geo';
import { speciesById } from '../data/provider';
import { Sheet, Sprite } from './components';
import { Capsule } from './game';
import { Segmented, Alert } from './kit';
import { useTeam } from './screens/Trials';
import { sfx, haptic } from '../app/audio';

export const flagOf = (region: string) => getRegion(region).flag ?? '';
export const placeOf = (region: string) => { try { return regionLabel(region); } catch { return region; } };
const errText = (e: unknown) => (e instanceof OnlineError ? e.message : 'Something went wrong. Please try again.');
export function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400); return d === 1 ? 'yesterday' : `${d} days ago`;
}

export function LensTag({ id }: { id: string }) {
  const l = LENSES[id];
  return <span className="ol-lens"><Capsule size={18} lens={l ? id : 'ripple'} /> {l?.name ?? 'Lens'}</span>;
}

/** The (up to 3) birds a player has posted for online duels. */
export function TeamStrip({ code }: { code: string | null }) {
  const card = useMemo(() => (code ? decodeDuel(code) : null), [code]);
  if (!card || !card.birds.length) return <p className="small muted">No duel team posted yet.</p>;
  return (
    <div className="ol-team">
      {card.birds.map((b, i) => { const sp = speciesById(b.id); return sp ? (
        <span key={i} className="ol-team-bird"><Sprite species={sp} parts={b.parts} scale={2} mode="static" /><small>{sp.common}</small><b>Lv{b.level}</b></span>
      ) : null; })}
    </div>
  );
}

/** One birder in a list: flag, name, level and a short stat line. */
export function PlayerRow({ p, right, onOpen }: { p: OnlinePlayer; right?: ReactNode; onOpen: () => void }) {
  return (
    <button className="ol-row" onClick={() => { sfx.select(); onOpen(); }} aria-label={`${p.name}, Trainer level ${p.level}, ${placeOf(p.region)}`}>
      <span className="ol-flag" aria-hidden>{flagOf(p.region)}</span>
      <span className="ol-who"><b>{p.name}</b><small>Lv{p.level} · {p.species} bird{p.species === 1 ? '' : 's'} · {p.wins} duel win{p.wins === 1 ? '' : 's'}</small></span>
      {right ?? <span className="ol-go" aria-hidden>›</span>}
    </button>
  );
}

/** A birder's card: their stats and team, with Duel, Add friend and Report. */
export function PlayerSheet({ p, friend, onClose, onFriendChange }: { p: OnlinePlayer; friend?: boolean; onClose: () => void; onFriendChange?: (id: string, isFriend: boolean) => void }) {
  const nav = useNav();
  const online = useGame((s) => s.online);
  const mine = online?.id === p.id;
  const [isFriend, setFriend] = useState(!!friend);
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false);
  const run = async (f: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await f(); nav.toast(done); return true; } catch (e) { sfx.error(); nav.toast(errText(e)); return false; } finally { setBusy(false); }
  };
  return (
    <Sheet onClose={onClose} label={`${p.name}’s card`}>
      <div className="ol-card">
        <div className="ol-card-head">
          <span className="ol-flag big" aria-hidden>{flagOf(p.region)}</span>
          <div className="grow"><b className="ol-card-name">{p.name}{mine ? ' (you)' : ''}</b><small>{placeOf(p.region)} · Trainer Lv{p.level}</small></div>
        </div>
        <dl className="ol-stats">
          <div><dt>Birds discovered</dt><dd>{p.species}</dd></div>
          <div><dt>Duel wins</dt><dd>{p.wins}</dd></div>
          <div><dt>Field Trials</dt><dd>{p.trials}/{RIVALS.length}</dd></div>
          <div><dt>Online record</dt><dd>{p.online_wins}–{p.online_losses}</dd></div>
          <div className="wide"><dt>Lens</dt><dd><LensTag id={p.lens} /></dd></div>
        </dl>
        <h3 className="ol-h">Duel team</h3>
        <TeamStrip code={p.team} />
        {!mine && (
          online ? (
            <div className="ol-actions">
              <button className="btn primary" disabled={!p.team} onClick={() => { haptic(14); onClose(); nav.open({ name: 'trials', duel: p.team!, foe: p.id }); }}>✦ Duel {p.name}</button>
              {isFriend
                ? <button className="btn" disabled={busy} onClick={() => run(() => removeFriend(p.id), `Removed ${p.name} from friends`).then((ok) => { if (ok) { setFriend(false); onFriendChange?.(p.id, false); } })}>✓ Friends · remove</button>
                : <button className="btn" disabled={busy} onClick={() => run(() => addFriend(p.code), `${p.name} added to friends`).then((ok) => { if (ok) { setFriend(true); onFriendChange?.(p.id, true); } })}>+ Add friend</button>}
              {reporting ? (
                <div className="ol-report">
                  <p className="small">Report <b>{p.name}</b> as an unkind or rude name? If several birders report it, it’s reset.</p>
                  <div className="row" style={{ gap: 8 }}>
                    <button className="btn grow" onClick={() => setReporting(false)}>Cancel</button>
                    <button className="btn grow danger" disabled={busy} onClick={() => run(() => reportPlayer(p.id, 'name'), 'Thanks for telling us.').then(() => setReporting(false))}>Report name</button>
                  </div>
                </div>
              ) : <button className="btn ghost small ol-report-btn" onClick={() => setReporting(true)}>Report name</button>}
            </div>
          ) : (
            <button className="btn primary" onClick={() => { onClose(); nav.open({ name: 'duel', tab: 'online' }); }}>Go online to duel</button>
          )
        )}
      </div>
    </Sheet>
  );
}

/** Live name check, shared by Go online and Change name. */
function useNameCheck(name: string) {
  const [why, setWhy] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    const n = name.trim();
    if (n.length < 3) { setWhy(n ? 'Use at least 3 letters.' : null); return; }
    setChecking(true);
    const t = setTimeout(() => { checkName(n).then(setWhy, () => setWhy(null)).finally(() => setChecking(false)); }, 450);
    return () => clearTimeout(t);
  }, [name]);
  return { why, checking };
}

export function GoOnline() {
  const nav = useNav();
  const st = useGame((s) => s);
  const [name, setName] = useState(st.trainerName || '');
  const { why, checking } = useNameCheck(name);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true); setErr(null);
    try { const p = await goOnline(name.trim()); sfx.select(); haptic(20); nav.toast(`You’re online! Your friend code is ${p.code}`); }
    catch (e) { sfx.error(); setErr(e instanceof OnlineError && e.code === 'name' ? e.message : errText(e)); }
    finally { setBusy(false); }
  };
  return (
    <div className="ol-join panel">
      <b className="ol-join-title">Duel birders anywhere</b>
      <p className="small">Go online to duel anyone by name or friend code, get on the leaderboards, and let others duel your birds while you’re away. QR duels still work without it.</p>
      <label className="ol-label" htmlFor="ol-name">Your name online</label>
      <input id="ol-name" className="ol-input" value={name} maxLength={16} autoComplete="off" onChange={(e) => setName(e.target.value)} placeholder="e.g. Owl Fan 42" aria-describedby="ol-name-help" />
      <p id="ol-name-help" className={`small ${why ? 'ol-bad' : 'muted'}`} role={why ? 'alert' : undefined}>{why ?? (checking ? 'Checking…' : '3–16 letters or numbers. Kind names only: other players can report unkind ones.')}</p>
      <details className="ol-public">
        <summary>What others will see</summary>
        <ul className="small">
          <li>Your name, trainer level and region ({placeOf(st.region)})</li>
          <li>Which birds you’ve discovered, your Field Trials progress and duel wins</li>
          <li>Your current lens and the 3 birds you post for duels</li>
        </ul>
        <p className="small muted">Never shared: your photos, your exact location, or anything else on this phone. No email or password needed. You can leave any time, and that deletes it all from the server.</p>
      </details>
      {err && <p className="small ol-bad" role="alert">{err}</p>}
      <button className="btn primary" disabled={busy || !!why || name.trim().length < 3} onClick={go}>{busy ? 'Going online…' : 'Go online'}</button>
    </div>
  );
}

function ChangeName({ onDone }: { onDone: () => void }) {
  const nav = useNav();
  const online = useGame((s) => s.online)!;
  const [name, setName] = useState(online.nameFlag ? '' : online.name);
  const { why, checking } = useNameCheck(name);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setOnline({ name: name.trim() });
    try {
      const r = await syncNow();
      if (r && (r as { name_error?: string | null }).name_error) { sfx.error(); nav.toast((r as { name_error: string }).name_error); }
      else { nav.toast('Name saved'); onDone(); }
    } catch (e) { nav.toast(errText(e)); } finally { setBusy(false); }
  };
  return (
    <div className="ol-rename">
      <input className="ol-input" value={name} maxLength={16} autoComplete="off" onChange={(e) => setName(e.target.value)} placeholder="New name" aria-label="New name online" />
      <p className={`small ${why ? 'ol-bad' : 'muted'}`}>{why ?? (checking ? 'Checking…' : ' ')}</p>
      <div className="row" style={{ gap: 8 }}>
        {!online.nameFlag && <button className="btn grow" onClick={onDone}>Cancel</button>}
        <button className="btn primary grow" disabled={busy || !!why || name.trim().length < 3} onClick={save}>Save name</button>
      </div>
    </div>
  );
}

type Tab = 'suggested' | 'friends' | 'recent';
/** The Online tab of the Duels screen. */
export function OnlinePanel() {
  const nav = useNav();
  const online = useGame((s) => s.online);
  const team = useTeam();
  const [tab, setTab] = useState<Tab>('suggested');
  const [q, setQ] = useState('');
  const [results, setResults] = useState<OnlinePlayer[] | null>(null);
  const [list, setList] = useState<{ tab: Tab; rows: OnlinePlayer[]; inbox?: InboxItem[] } | null>(null);
  const [friendIds, setFriendIds] = useState<Set<string>>(new Set());
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<OnlinePlayer | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [picking, setPicking] = useState(false);
  const [code, setCode] = useState('');
  const [leaving, setLeaving] = useState(false);

  useEffect(() => { if (online) syncNow(false).catch(() => {}); }, [online?.id]);
  useEffect(() => { if (online) getFriends().then((f) => setFriendIds(new Set(f.map((x) => x.id))), () => {}); }, [online?.id]);
  useEffect(() => {
    if (!online) return;
    let live = true; setErr(null); setList(null);
    const load = tab === 'suggested' ? findPlayers('').then((rows) => ({ tab, rows }))
      : tab === 'friends' ? getFriends().then((rows) => ({ tab, rows }))
      : getInbox().then((inbox) => { if (inbox[0]) setOnline({ inboxSeen: inbox[0].at }); return { tab, rows: [], inbox }; });
    load.then((r) => { if (live) setList(r); }, (e) => { if (live) setErr(errText(e)); });
    return () => { live = false; };
  }, [tab, online?.id]);

  if (!online) return <GoOnline />;
  const posted = (online.team.length ? online.team : team.slice(0, 3).map((c) => c.sp.id)).filter((id) => team.some((c) => c.sp.id === id)).slice(0, 3);
  const toggle = (id: string) => {
    sfx.select();
    const next = posted.includes(id) ? posted.filter((x) => x !== id) : posted.length >= 3 ? [...posted.slice(1), id] : [...posted, id];
    setOnline({ team: next });
  };
  const search = async () => {
    if (!q.trim()) { setResults(null); return; }
    try { setResults(await findPlayers(q)); } catch (e) { nav.toast(errText(e)); }
  };
  const share = async () => {
    const text = `Duel me on BirdlyQuest! My friend code is ${online.code}`;
    try { if (navigator.share) { await navigator.share({ title: 'BirdlyQuest', text }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(online.code); nav.toast('Friend code copied'); } catch { nav.toast(`Your friend code is ${online.code}`); }
  };
  const onFriendChange = (id: string, on: boolean) => setFriendIds((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });

  return (
    <div className="ol-panel">
      {online.nameFlag && !renaming && (
        <Alert action={<button className="btn small" onClick={() => setRenaming(true)}>Pick a name</button>}>Other birders reported your name, so it was reset. Please pick a new, kind one.</Alert>
      )}
      {!online.nameFlag && online.nameError && !renaming && (
        <Alert action={<button className="btn small" onClick={() => setRenaming(true)}>Change</button>}>“{online.name}” wasn’t allowed: {online.nameError}</Alert>
      )}

      <div className="ol-me panel">
        <div className="ol-me-top">
          <div className="grow"><small className="muted">You’re online as</small><b className="ol-me-name">{online.name}</b></div>
          <button className="ol-code" onClick={share} aria-label={`Your friend code ${online.code}. Share it`}><small>Friend code</small><b>{online.code}</b></button>
        </div>
        {renaming ? <ChangeName onDone={() => setRenaming(false)} /> : (
          <div className="ol-me-btns">
            <button className="btn small" onClick={() => setPicking((v) => !v)} aria-expanded={picking}>Your duel team ▾</button>
            <button className="btn small" onClick={() => nav.open({ name: 'leaderboard' })}>🏆 Leaderboard</button>
            <button className="btn small ghost" onClick={() => setRenaming(true)}>Change name</button>
          </div>
        )}
        {picking && (
          <div className="ol-pick">
            <p className="small muted">Pick up to 3 birds. Other birders duel these, played by the computer, even when you’re away.</p>
            <div className="duel-pick">
              {team.slice(0, 12).map((c) => (
                <button key={c.sp.id} className={`duel-bird ${posted.includes(c.sp.id) ? 'on' : ''}`} aria-pressed={posted.includes(c.sp.id)} onClick={() => toggle(c.sp.id)}>
                  <span className="duel-bird-art"><Sprite species={c.sp} parts={c.parts} scale={2} mode="static" /></span>
                  <span className="duel-bird-name">{c.sp.common}</span><span className="duel-bird-lv">Lv{c.level}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <form className="ol-search" onSubmit={(e) => { e.preventDefault(); search(); }}>
        <input className="ol-input" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setResults(null); }} placeholder="Name or friend code" aria-label="Find a birder by name or friend code" />
        <button className="btn primary" type="submit" disabled={!q.trim()}>Find</button>
      </form>
      {results && (
        <div className="ol-list" aria-label="Search results">
          {results.length ? results.map((p) => <PlayerRow key={p.id} p={p} onOpen={() => setOpen(p)} />) : <p className="small muted">No birders found. Friend codes are 6 letters and numbers, like {online.code}.</p>}
        </div>
      )}

      <Segmented<Tab> label="Birders" value={tab} onChange={setTab} options={[{ id: 'suggested', label: 'Near your level' }, { id: 'friends', label: 'Friends' }, { id: 'recent', label: 'Recent duels' }]} />
      {err && <p className="small ol-bad" role="alert">{err}</p>}
      {!list && !err && <p className="small muted ol-loading">Loading…</p>}
      {list?.tab === tab && tab !== 'recent' && (
        <div className="ol-list">
          {tab === 'friends' && (
            <form className="ol-search" onSubmit={async (e) => { e.preventDefault(); try { const f = await addFriend(code); nav.toast(`${f.name} added to friends`); setCode(''); onFriendChange(f.id, true); setList({ tab, rows: [...list.rows.filter((x) => x.id !== f.id), f] }); } catch (er) { sfx.error(); nav.toast(errText(er)); } }}>
              <input className="ol-input" value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Add by friend code" aria-label="Friend code to add" />
              <button className="btn" type="submit" disabled={code.trim().length !== 6}>Add</button>
            </form>
          )}
          {list.rows.length ? list.rows.map((p) => <PlayerRow key={p.id} p={p} onOpen={() => setOpen(p)} />)
            : <p className="small muted">{tab === 'friends' ? 'No friends yet. Birders you duel are added here, or add one by friend code.' : 'No other birders online near your level yet. Share your friend code to invite some!'}</p>}
        </div>
      )}
      {list?.tab === tab && tab === 'recent' && (
        <div className="ol-list">
          {list.inbox?.length ? list.inbox.map((d, i) => (
            <PlayerRow key={i} p={d.other} onOpen={() => setOpen(d.other)}
              right={<span className={`ol-result ${d.won ? 'won' : 'lost'}`}>{d.defended ? (d.won ? 'Your team held!' : 'They won') : (d.won ? 'You won' : 'You lost')}<small>{d.defended ? 'dueled you' : 'you dueled'} · {ago(d.at)}</small></span>} />
          )) : <p className="small muted">No duels yet. When someone duels your team, you’ll see it here.</p>}
        </div>
      )}

      <div className="ol-leave">
        {leaving ? (
          <div className="panel">
            <p className="small">Leave online? This deletes your online player, friends and leaderboard entries. Your birds and progress on this phone stay.</p>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn grow" onClick={() => setLeaving(false)}>Stay online</button>
              <button className="btn grow danger" onClick={async () => { try { await leaveOnline(); nav.toast('You’ve left online play'); } catch (e) { nav.toast(errText(e)); } setLeaving(false); }}>Leave online</button>
            </div>
          </div>
        ) : <button className="btn ghost small" onClick={() => setLeaving(true)}>Leave online play</button>}
      </div>

      {open && <PlayerSheet p={open} friend={friendIds.has(open.id)} onClose={() => setOpen(null)} onFriendChange={onFriendChange} />}
    </div>
  );
}
