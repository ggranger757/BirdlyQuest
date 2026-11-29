// Online play (v1.53): duels with anyone by name or friend code, and leaderboards. Backed by Supabase.
// No sign-up: going online makes a random secret on this phone. The server stores only its hash and checks it on every
// change, so only this phone can update its player. Everything goes through the bq_* database functions
// (supabase/migrations/20261129_bq_online.sql); the publishable key below is public by design.
import { getState, setOnline, subscribe } from './store';
import { discoveredIds, postedTeam } from './team';
import { trainerLevel } from '../core/xp';

export const SUPABASE_URL = 'https://pwimnfvbufqobtvxjnze.supabase.co';
const KEY = 'sb_publishable_oLALTnwK-CwP1phPcXFlSw_b-qK6Iqi';

export interface OnlinePlayer {
  id: string; name: string; code: string; region: string; level: number; xp: number; species: number; trials: number;
  lens: string; wins: number; online_wins: number; online_losses: number; team: string | null; last_seen: string;
}
export interface BoardRow extends OnlinePlayer { rank: number; value: number }
export interface Board { week_start: string; total: number; rows: BoardRow[]; me: BoardRow | null }
export interface InboxItem { at: string; defended: boolean; won: boolean; other: OnlinePlayer }
export type Stat = 'level' | 'species' | 'wins' | 'trials';
export interface BoardQuery { stat: Stat; period: 'all' | 'week'; country?: string | null; region?: string | null; bird?: string | null; friends?: boolean; limit?: number }

/** An error with a message that can be shown to a player as is. */
export class OnlineError extends Error { constructor(public code: string, message: string) { super(message); } }
const FRIENDLY: Record<string, string> = {
  not_signed_in: 'This phone is no longer signed in online. Go online again to continue.',
  slow_down: 'That’s a lot in a short time. Please wait a little and try again.',
  no_such_code: 'No birder has that friend code. Check the letters and try again.',
  own_code: 'That’s your own friend code!',
  no_such_player: 'That birder isn’t online any more.',
  bad_secret: 'Something went wrong going online. Please try again.',
  offline: 'You’re offline. Connect to the internet and try again.',
};

let fetcher: typeof fetch = (...a) => fetch(...a);
/** Tests swap the network for a fake server. */
export function setFetcher(f: typeof fetch) { fetcher = f; }

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 15000) : null;
  let res: Response;
  try {
    res = await fetcher(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(args), signal: ctl?.signal,
    });
  } catch { throw new OnlineError('offline', FRIENDLY.offline); } finally { if (timer) clearTimeout(timer); }
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const msg: string = body?.message ?? `error_${res.status}`;
    if (msg.startsWith('name: ')) throw new OnlineError('name', msg.slice(6));
    throw new OnlineError(msg, FRIENDLY[msg] ?? 'The online service had a problem. Please try again in a moment.');
  }
  return body as T;
}

const newSecret = () => { const b = new Uint8Array(32); crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); };
const me = () => { const o = getState().online; if (!o) throw new OnlineError('not_signed_in', FRIENDLY.not_signed_in); return o; };
/** Our player was removed (left online on another copy, or the server lost it): forget it here too. */
async function guard<T>(p: Promise<T>): Promise<T> {
  try { return await p; } catch (e) { if (e instanceof OnlineError && e.code === 'not_signed_in') setOnline(null); throw e; }
}

/** Null when the name is fine, otherwise why not (checked by the server, the same check used when saving). */
export const checkName = (name: string) => rpc<string | null>('bq_check_name', { p_name: name });

export async function goOnline(name: string): Promise<OnlinePlayer> {
  const s = getState(), secret = newSecret();
  const p = await rpc<OnlinePlayer>('bq_register', { p_secret: secret, p_name: name, p_region: s.region });
  setOnline({ id: p.id, secret, code: p.code, name: p.name, team: postedTeam(s).ids, lastSync: 0 });
  await syncNow().catch(() => {});
  return p;
}

let syncing: Promise<OnlinePlayer | null> | null = null;
let lastSent = '';
function payload() {
  const s = getState(), o = s.online!;
  return {
    name: o.name, region: s.region, level: trainerLevel(s.xp).level, xp: s.xp, species: discoveredIds(s),
    trials: s.trials?.cleared ?? 0, lens: s.lens, qr_wins: s.trials?.duelWins ?? 0, team: postedTeam(s).code,
  };
}
/** Send this phone's current stats and team. Safe to call often: it skips when nothing changed (unless forced). */
export function syncNow(force = true): Promise<OnlinePlayer | null> {
  const o = getState().online;
  if (!o) return Promise.resolve(null);
  const p = payload(), key = JSON.stringify(p);
  if (!force && key === lastSent) return Promise.resolve(null);
  if (syncing) return syncing;
  syncing = guard(rpc<OnlinePlayer & { name_flag: boolean; name_error: string | null }>('bq_sync', { p_id: o.id, p_secret: o.secret, p }))
    .then((r) => {
      lastSent = key;
      // a refused name keeps the old one on the server; reported names are reset there
      setOnline({ lastSync: Date.now(), code: r.code, nameFlag: r.name_flag, nameError: r.name_error, ...(r.name_flag ? { name: r.name } : {}) });
      return r;
    })
    .finally(() => { syncing = null; });
  return syncing;
}

export async function leaveOnline() {
  const o = me();
  await rpc('bq_leave', { p_id: o.id, p_secret: o.secret }).catch((e) => { if (!(e instanceof OnlineError && e.code === 'not_signed_in')) throw e; });
  setOnline(null);
}

export const findPlayers = (q: string) => rpc<OnlinePlayer[]>('bq_find', { p_query: q, p_me: getState().online?.id ?? null });
export const getPlayer = (id: string) => rpc<OnlinePlayer | null>('bq_player', { p_id: id });
export const getBoard = (q: BoardQuery) => rpc<Board>('bq_board', {
  p_stat: q.stat, p_period: q.period, p_country: q.country ?? null, p_region: q.region ?? null, p_bird: q.bird ?? null,
  p_me: getState().online?.id ?? null, p_friends: !!q.friends, p_limit: q.limit ?? 50,
});
export const getInbox = () => { const o = me(); return guard(rpc<InboxItem[]>('bq_inbox', { p_id: o.id, p_secret: o.secret })); };
export const getFriends = () => { const o = me(); return guard(rpc<OnlinePlayer[]>('bq_friends_list', { p_id: o.id, p_secret: o.secret })); };
export const addFriend = (code: string) => { const o = me(); return guard(rpc<OnlinePlayer>('bq_add_friend', { p_id: o.id, p_secret: o.secret, p_code: code })); };
export const removeFriend = (id: string) => { const o = me(); return guard(rpc<null>('bq_remove_friend', { p_id: o.id, p_secret: o.secret, p_friend: id })); };
export const reportPlayer = (id: string, reason: string) => { const o = me(); return guard(rpc<null>('bq_report', { p_id: o.id, p_secret: o.secret, p_player: id, p_reason: reason })); };
export const recordDuel = (foe: string, won: boolean) => { const o = me(); return guard(rpc<{ counted: boolean }>('bq_record_duel', { p_id: o.id, p_secret: o.secret, p_foe: foe, p_won: won })); };

/** Keep the server up to date in the background: on start, when the app comes back, and a few seconds after stats change. */
export function startOnlineSync(): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let fp = '';
  const soon = (ms: number) => { if (timer) clearTimeout(timer); timer = setTimeout(() => { syncNow(false).catch(() => {}); }, ms); };
  const onChange = () => {
    const s = getState(); if (!s.online) return;
    const next = [s.online.id, s.online.name, s.region, s.xp, s.sightings.length, s.trials?.cleared, s.trials?.duelWins, s.lens, s.online.team.join()].join('|');
    if (next !== fp) { fp = next; soon(8000); }
  };
  const onVisible = () => { const o = getState().online; if (document.visibilityState === 'visible' && o && Date.now() - (o.lastSync ?? 0) > 120000) soon(500); };
  const unsub = subscribe(onChange);
  document.addEventListener('visibilitychange', onVisible);
  if (getState().online) soon(1500);
  return () => { unsub(); document.removeEventListener('visibilitychange', onVisible); if (timer) clearTimeout(timer); };
}
