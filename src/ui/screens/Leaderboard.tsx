// Leaderboards (v1.53): online birders, all time or this week, everywhere / your country / your state, everyone or just
// friends, and optionally only those who found a bird. Since v1.61 every card shows all four stats at once (level, birds,
// duel wins, Field Trials) and the board is ranked by level (XP; XP gained this week on the weekly board).
import { useEffect, useMemo, useState } from 'react';
import { useNav } from '../nav';
import { useGame } from '../../app/store';
import { getBoard, OnlineError, type Board, type BoardRow, type Stat } from '../../app/online';
import { allKnownSpecies } from '../../data/provider';
import { getRegion } from '../../data/geo';
import { RIVALS } from '../../core/trials';
import { TopBar } from '../components';
import { Capsule } from '../game';
import { Segmented } from '../kit';
import { PlayerSheet, flagOf } from '../Online';
import { LENSES } from '../../core/lenses';

const n = (x: number) => x.toLocaleString();
const pl = (x: number, w: string) => `${n(x)} ${w}${x === 1 ? '' : 's'}`;
const STAT: Stat = 'level';   // the board's order: level (XP)

/** The four stats, side by side on every card. */
function Stats({ r }: { r: BoardRow }) {
  const cells: [string, string][] = [['Level', `Lv${r.level}`], ['Birds', n(r.species)], ['Duel wins', n(r.wins)], ['Trials', `${r.trials}/${RIVALS.length}`]];
  return <span className="lb-stats" aria-hidden>{cells.map(([k, v]) => <span key={k} className="lb-stat"><b>{v}</b><small>{k}</small></span>)}</span>;
}
const sayRow = (r: BoardRow, week: boolean) => `Rank ${r.rank}: ${r.name}, level ${r.level}, ${pl(r.species, 'bird')}, ${pl(r.wins, 'duel win')}, ${r.trials} of ${RIVALS.length} Field Trials${week ? `, ${n(r.value)} XP this week` : ''}`;
const medal = (rank: number) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`);

export function Leaderboard() {
  const nav = useNav();
  const online = useGame((s) => s.online);
  const region = useGame((s) => s.region);
  const [period, setPeriod] = useState<'all' | 'week'>('all');
  const [where, setWhere] = useState<'all' | 'country' | 'state'>('all');
  const [who, setWho] = useState<'all' | 'friends'>('all');
  const [bird, setBird] = useState('');
  const [board, setBoard] = useState<Board | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<BoardRow | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const r = getRegion(region), country = region.split('-')[0], hasState = region.includes('-');
  const birds = useMemo(() => allKnownSpecies().slice().sort((a, b) => a.common.localeCompare(b.common)), []);
  const friendsOnly = who === 'friends' && !!online;

  useEffect(() => {
    let live = true; setErr(null);
    getBoard({ stat: STAT, period, country: where === 'all' ? null : country, region: where === 'state' ? region : null, bird: bird || null, friends: friendsOnly, limit: 100 })
      .then((b) => { if (live) setBoard(b); }, (e) => { if (live) { setBoard(null); setErr(e instanceof OnlineError ? e.message : 'Couldn’t load the leaderboard.'); } });
    return () => { live = false; };
  }, [period, where, who, bird, online?.id, region]);

  const active = [where !== 'all', who !== 'all', !!bird].filter(Boolean).length;
  const week = period === 'week';
  const filterLine = [where === 'all' ? 'Everywhere' : where === 'country' ? r.countryName : r.name, who === 'friends' ? 'friends' : null,
    bird ? `found ${birds.find((b) => b.id === bird)?.common ?? 'that bird'}` : null].filter(Boolean).join(' · ');

  return (
    <div className="overlay lb">
      <TopBar title="Leaderboard" onBack={nav.back} />
      <div className="screen">
        <div className="lb-bar">
          <Segmented<'all' | 'week'> label="Time" value={period} onChange={setPeriod} options={[{ id: 'all', label: 'All time' }, { id: 'week', label: 'This week' }]} />
          <button className={`btn small lb-filter-btn ${active ? 'on' : ''}`} aria-expanded={showFilters} onClick={() => setShowFilters((v) => !v)}>
            Filters{active ? ` · ${active}` : ''} ▾
          </button>
        </div>
        {showFilters && (
          <div className="lb-filters panel">
            <label className="lb-field"><span>Where</span>
              <select value={where} onChange={(e) => setWhere(e.target.value as typeof where)}>
                <option value="all">Everywhere</option>
                <option value="country">{r.flag ?? ''} {r.countryName}</option>
                {hasState && <option value="state">{r.name}</option>}
              </select>
            </label>
            <label className="lb-field"><span>Who</span>
              <select value={who} onChange={(e) => setWho(e.target.value as typeof who)} disabled={!online}>
                <option value="all">Everyone</option>
                <option value="friends">Friends only</option>
              </select>
            </label>
            {!online && <p className="small muted">Go online to filter by friends.</p>}
            <label className="lb-field"><span>Has discovered</span>
              <select value={bird} onChange={(e) => setBird(e.target.value)}>
                <option value="">Any bird</option>
                {birds.map((b) => <option key={b.id} value={b.id}>{b.common}</option>)}
              </select>
            </label>
            {active > 0 && <button className="btn small ghost" onClick={() => { setWhere('all'); setWho('all'); setBird(''); }}>Clear filters</button>}
          </div>
        )}
        <p className="small muted lb-scope">{filterLine}{week ? ` · since Monday` : ''}{board ? ` · ${n(board.total)} birder${board.total === 1 ? '' : 's'}` : ''}</p>

        {err && <p className="small ol-bad" role="alert">{err}</p>}
        {!board && !err && <p className="small muted">Loading…</p>}
        {board && (
          <ol className="lb-list" aria-label="Leaderboard">
            {board.rows.map((row) => (
              <li key={row.id}>
                <button className={`lb-row ${row.id === online?.id ? 'me' : ''} ${row.rank <= 3 ? 'top' : ''}`} onClick={() => setOpen(row)}
                  aria-label={`${sayRow(row, week)}, lens ${LENSES[row.lens]?.name ?? ''}`}>
                  <span className="lb-rank" aria-hidden>{medal(row.rank)}</span>
                  <span className="ol-flag" aria-hidden>{flagOf(row.region)}</span>
                  <span className="lb-who"><b>{row.name}{row.id === online?.id ? ' (you)' : ''}</b>{week && <small>+{n(row.value)} XP this week</small>}</span>
                  <span className="lb-lens" title={LENSES[row.lens]?.name} aria-hidden><Capsule size={22} lens={LENSES[row.lens] ? row.lens : 'ripple'} /></span>
                  <Stats r={row} />
                </button>
              </li>
            ))}
            {!board.rows.length && <li className="small muted lb-empty">{week ? 'Nobody has gained anything here yet this week. Be the first!' : 'No birders match these filters yet.'}</li>}
          </ol>
        )}

        <div className="lb-me">
          {online ? (
            board?.me ? (
              board.rows.some((x) => x.id === online.id) ? null : (
                <button className="lb-row me" onClick={() => setOpen(board.me!)} aria-label={`${sayRow(board.me, week)}, of ${n(board.total)}`}>
                  <span className="lb-rank" aria-hidden>#{board.me.rank}</span><span className="ol-flag" aria-hidden>{flagOf(board.me.region)}</span>
                  <span className="lb-who"><b>{board.me.name} (you)</b><small>{week ? `+${n(board.me.value)} XP this week · ` : ''}of {n(board.total)}</small></span>
                  <Stats r={board.me} />
                </button>
              )
            ) : board ? <p className="small muted">{week ? 'You haven’t gained anything here yet this week.' : 'You don’t match these filters.'}</p> : null
          ) : (
            <div className="panel lb-join"><p className="small">Go online to appear on the leaderboard and duel these birders.</p>
              <button className="btn primary" onClick={() => nav.open({ name: 'duel', tab: 'online' })}>Go online</button></div>
          )}
        </div>
      </div>
      {open && <PlayerSheet p={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
