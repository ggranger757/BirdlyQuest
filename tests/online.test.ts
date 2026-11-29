import { describe, it, expect } from 'vitest';
import { setState, getState, setOnline } from '../src/app/store';
import { setFetcher, goOnline, syncNow, recordDuel, OnlineError, checkName, leaveOnline } from '../src/app/online';
import { postedTeam, discoveredIds } from '../src/app/team';
import { decodeDuel } from '../src/core/duel';

type Call = { fn: string; body: Record<string, unknown>; headers: Record<string, string> };
const calls: Call[] = [];
async function failure(p: Promise<unknown>): Promise<OnlineError> { try { await p; } catch (e) { return e as OnlineError; } throw new Error('expected a failure'); }
function serve(handler: (fn: string, body: Record<string, unknown>) => { status?: number; json: unknown }) {
  setFetcher((async (url: string, init: RequestInit) => {
    const fn = String(url).split('/rpc/')[1], body = JSON.parse(String(init.body));
    calls.push({ fn, body, headers: init.headers as Record<string, string> });
    const r = handler(fn, body);
    return { ok: (r.status ?? 200) < 400, status: r.status ?? 200, text: async () => JSON.stringify(r.json) } as Response;
  }) as typeof fetch);
}
const sighting = (id: string, speciesId: string, level: number) => ({ id, speciesId, region: 'US-IL', habitat: 'urban', capturedAt: '2026-11-01T10:00:00Z', day: '2026-11-01', hour: 10,
  phase: 'day', mode: 'photo', verification: 'verified', fieldcraft: { total: 60 }, coaching: [], rarity: 'common', xp: 10, feathers: 10, sprite: { bg: 'moss' }, palette: null,
  photoId: null, firstRecord: true, newPlumage: false, timesSeen: 1, note: '', level });

describe('online play', () => {
  setState((s) => ({ ...s, region: 'US-IL', xp: 3000, lens: 'ripple', trainerName: 'Gaston', trials: { cleared: 4, wins: 4, duelWins: 2 },
    sightings: [sighting('a', 'amerob', 9), sighting('b', 'norcar', 15), sighting('c', 'blujay', 12), sighting('d', 'amerob', 4), { ...sighting('e', 'houspa', 30), mode: 'seen' }] as never }));

  it('posts your strongest 3 birds unless you picked some, and only counts discovered birds', () => {
    expect(discoveredIds(getState())).toEqual(['amerob', 'blujay', 'norcar']);
    const auto = postedTeam(getState());
    expect(auto.ids).toEqual(['norcar', 'blujay', 'amerob']);
    expect(decodeDuel(auto.code!)!.birds.map((b) => b.level)).toEqual([15, 12, 9]);
  });

  it('goes online with a long random secret and syncs stats', async () => {
    calls.length = 0;
    serve((fn) => fn === 'bq_register' ? { json: { id: 'p1', code: 'ABC234', name: 'Owl Fan' } }
      : { json: { id: 'p1', code: 'ABC234', name: 'Owl Fan', name_flag: false, name_error: null } });
    await goOnline('Owl Fan');
    const o = getState().online!;
    expect(o.id).toBe('p1'); expect(o.code).toBe('ABC234'); expect(o.secret).toMatch(/^[0-9a-f]{64}$/);
    expect(calls[0].headers.apikey).toMatch(/^sb_publishable_/);
    expect('Authorization' in calls[0].headers).toBe(false);
    const sync = calls.find((c) => c.fn === 'bq_sync')!;
    expect(sync.body.p_secret).toBe(o.secret);
    const p = sync.body.p as Record<string, unknown>;
    expect([p.name, p.region, p.xp, p.trials, p.qr_wins, p.lens]).toEqual(['Owl Fan', 'US-IL', 3000, 4, 2, 'ripple']);
    expect(p.species).toEqual(['amerob', 'blujay', 'norcar']);
  });

  it('skips a background sync when nothing changed, but always sends a forced one', async () => {
    calls.length = 0;
    await syncNow(false);
    expect(calls.length).toBe(0);
    await syncNow(true);
    expect(calls.length).toBe(1);
  });

  it('keeps a picked team', async () => {
    setOnline({ team: ['amerob'] });
    expect(postedTeam(getState()).ids).toEqual(['amerob']);
  });

  it('turns server errors into friendly messages', async () => {
    serve(() => ({ status: 400, json: { message: 'slow_down' } }));
    expect((await failure(recordDuel('p2', true))).message).toMatch(/wait a little/);
    serve(() => ({ status: 400, json: { message: 'name: Please pick a friendlier name.' } }));
    const e = await failure(goOnline('rude'));
    expect([e.code, e.message]).toEqual(['name', 'Please pick a friendlier name.']);
    setFetcher((async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch);
    expect((await failure(checkName('x'))).code).toBe('offline');
  });

  it('forgets the online player when the server no longer knows it', async () => {
    setOnline({ id: 'p1', secret: 'f'.repeat(64), code: 'ABC234', name: 'Owl Fan', team: [] });
    serve(() => ({ status: 400, json: { message: 'not_signed_in' } }));
    expect((await failure(syncNow())) instanceof OnlineError).toBe(true);
    expect(getState().online === undefined).toBe(true);
  });

  it('leaving online clears it here even if the server already forgot it', async () => {
    setOnline({ id: 'p1', secret: 'f'.repeat(64), code: 'ABC234', name: 'Owl Fan', team: [] });
    serve(() => ({ status: 400, json: { message: 'not_signed_in' } }));
    await leaveOnline();
    expect(getState().online === undefined).toBe(true);
  });
});
