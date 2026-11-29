// Your duel team: the best photo of each bird species you've discovered (plus your partner bird), strongest first.
import type { GameState } from '../core/model';
import type { Contender } from '../core/trials';
import { counts, speciesOf } from './store';
import { speciesById } from '../data/provider';
import { encodeDuel } from '../core/duel';
import { trainerLevel } from '../core/xp';

export function teamOf(sightings: GameState['sightings'], partner: GameState['partner']): Contender[] {
  const best = new Map<string, Contender>();
  for (const x of sightings) {
    if (!counts(x) || !x.speciesId) continue;
    const c: Contender = { sp: speciesOf(x), level: Math.min(50, x.level ?? 5), quality: x.fieldcraft?.total ?? 40, parts: x.sprite?.parts, sightingId: x.id };
    const prev = best.get(x.speciesId);
    if (!prev || c.level + c.quality / 10 > prev.level + prev.quality / 10) best.set(x.speciesId, c);
  }
  if (partner && !best.has(partner.speciesId)) {
    const sp = speciesById(partner.speciesId);
    if (sp) best.set(sp.id, { sp, level: 5, quality: 40, parts: partner.parts, sightingId: 'partner' });
  }
  return [...best.values()].sort((a, b) => b.level - a.level);
}

/** Species ids you've discovered (photographed or logged and verified), as the BirdDex counts them. */
export function discoveredIds(s: GameState): string[] {
  return [...new Set(s.sightings.filter(counts).map((x) => x.speciesId!))].sort();
}

/** The team you've posted for online duels (up to 3 picked birds, else your strongest 3), packed as a duel code. */
export function postedTeam(s: GameState): { ids: string[]; code: string | null } {
  const team = teamOf(s.sightings, s.partner);
  const picked = (s.online?.team ?? []).map((id) => team.find((c) => c.sp.id === id)).filter((c): c is Contender => !!c);
  const birds = (picked.length ? picked : team).slice(0, 3);
  if (!birds.length) return { ids: [], code: null };
  return {
    ids: birds.map((c) => c.sp.id),
    code: encodeDuel({ name: s.online?.name || s.trainerName || 'Birder', trainerLevel: trainerLevel(s.xp).level,
      birds: birds.map((c) => ({ id: c.sp.id, level: c.level, quality: c.quality, parts: c.parts })) }),
  };
}
