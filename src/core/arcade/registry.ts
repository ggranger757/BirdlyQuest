// Every playable event: how to build its sim (already normalised) and the bot that plays it for calibration.
import type { GameId, Sim, SimSetup } from './types';
import { NO_INPUT } from './types';
import { calibrated, errFor, lapses, press, type BotFactory, type GameDef } from './sim';
import { createDash } from './games/windward-dash';
import { createSkyring } from './games/skyring';
import { laneAt, type RaceState } from './engines/runner';
import type { OrbitState } from './engines/orbit';
import { def as flycatcher } from './games/flycatcher';
import { def as beakBerry } from './games/beak-berry';
import { def as berryVolley } from './games/berry-volley';
import { def as kingfisherDive } from './games/kingfisher-dive';
import { def as glacierGlide } from './games/glacier-glide';
import { def as storkStack } from './games/stork-stack';
import { def as featherPop } from './games/feather-pop';
import { def as drumline } from './games/drumline';
import { def as pigeonPost } from './games/pigeon-post';
import { def as thermalLadder } from './games/thermal-ladder';
import { def as stoop } from './games/stoop';
import { dawnDef, courtDef } from './engines/callresponse';
import { def as murmuration } from './games/murmuration';
import { def as nightWatch } from './games/night-watch';
import { def as plumagePairs } from './games/plumage-pairs';
import { def as hawkEye } from './games/hawk-eye';
import { def as echoChase } from './games/echo-chase';
import { def as hoverSip } from './games/hover-sip';
import { def as skyJoust } from './games/sky-joust';
import { createRelay, relayBot, type Leg } from './engines/relay';

export interface Entry { make: (s: SimSetup) => Sim<any>; bot: BotFactory<any> }

const dashBot: BotFactory<RaceState> = (p, r) => {
  let lapse = 0, aim = 0, aimT = 0;
  return (st, dt) => {
    if (lapse > 0) { lapse -= dt; return { ...NO_INPUT, down: st.held }; }
    if (r() < p.lapse * dt) lapse = 0.5;
    aimT -= dt; if (aimT <= 0) { aimT = p.react; aim = (r() * 2 - 1) * p.err * 600; }
    const ahead = laneAt(st.lane, st.x + st.speed * (0.12 + p.react * 0.5)) + aim;
    const down = st.y > ahead + 4 ? true : st.vy > 160 && st.y > ahead - 20;
    return { ...NO_INPUT, down, boost: st.charges > 0 && st.boostT <= 0 && r() < 0.5 };
  };
};
const skyBot: BotFactory<OrbitState> = (p, r) => {
  const away = lapses(p, r);
  return (st, dt) => {
    if (away(dt)) return NO_INPUT;
    for (const g of st.gates) {
      if (g.judged) continue;
      const when = g.arrive + errFor(g.id, Math.floor(p.err * 1000)) * p.err * 1.6;
      if (st.t < when && st.t + dt >= when) return press(g.orbit === 0 ? 0.25 : 0.75, 0.8);
    }
    return NO_INPUT;
  };
};

const cal = (d: GameDef): Entry => ({ make: (s) => calibrated(d, s), bot: d.bot });
export const REGISTRY: Partial<Record<GameId, Entry>> = {
  'windward-dash': { make: createDash, bot: dashBot },
  skyring: { make: createSkyring, bot: skyBot },
  flycatcher: cal(flycatcher),
  'beak-berry': cal(beakBerry),
  'berry-volley': cal(berryVolley),
  'kingfisher-dive': cal(kingfisherDive),
  'glacier-glide': cal(glacierGlide),
  'stork-stack': cal(storkStack),
  'feather-pop': cal(featherPop),
  drumline: cal(drumline),
  'pigeon-post': cal(pigeonPost),
  'thermal-ladder': cal(thermalLadder),
  stoop: cal(stoop),
  'dawn-chorus': cal(dawnDef),
  'courtship-stage': cal(courtDef),
  murmuration: cal(murmuration),
  'night-watch': cal(nightWatch),
  'plumage-pairs': cal(plumagePairs),
  'hawk-eye': cal(hawkEye),
  'echo-chase': cal(echoChase),
  'hover-sip': cal(hoverSip),
  'sky-joust': cal(skyJoust),
};

/** Aviary Relay: four short legs from across the Circuit. Champion's Gauntlet: a race, an orbit, then the duel. */
export const RELAY_LEGS: Leg[] = [{ id: 'windward-dash', seconds: 15 }, { id: 'skyring', seconds: 15 }, { id: 'beak-berry', seconds: 15 }, { id: 'hover-sip', seconds: 15 }];
export const GAUNTLET_LEGS: Leg[] = [{ id: 'windward-dash', seconds: 40 }, { id: 'skyring', seconds: 40 }, { id: 'sky-joust', seconds: 60 }];
const lookup = () => REGISTRY;
REGISTRY['aviary-relay'] = { make: (s) => createRelay(s, RELAY_LEGS, false, lookup), bot: relayBot(lookup) };
REGISTRY['champions-gauntlet'] = { make: (s) => createRelay(s, GAUNTLET_LEGS, true, lookup), bot: relayBot(lookup) };
