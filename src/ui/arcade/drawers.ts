// Which drawer paints which event. Each takes the shared draw environment and the running sim.
import type { GameId, Sim } from '../../core/arcade/types';
import type { RaceState } from '../../core/arcade/engines/runner';
import type { OrbitState } from '../../core/arcade/engines/orbit';
import { CUP_BY_ID } from '../../core/arcade/cups';
import { dashConfig } from '../../core/arcade/games/windward-dash';
import { makeDashDrawer } from './draw-dash';
import { makeSkyDrawer } from './draw-sky';
import { atlasFor, type DrawEnv } from './kit';
import { beakDrawer, drumDrawer, flyDrawer, volleyDrawer, type Drawer } from './draw/hedgerow';
import { featherDrawer, glacierDrawer, kingfisherDrawer, storkDrawer } from './draw/waterside';
import { stoopDrawer, thermalDrawer } from './draw/gale';
import { courtDrawer, dawnDrawer, murmDrawer } from './draw/chorus';
import { echoDrawer, hawkDrawer, nightDrawer, pairsDrawer } from './draw/moon';
import { hoverDrawer, joustDrawer, relayDrawer } from './draw/crown';

export type { Drawer };
type Make = (env: DrawEnv, sim: Sim<any>) => Drawer;

export const DRAWERS: Partial<Record<GameId, Make>> = {
  'windward-dash': (env, sim) => {
    const cfg = dashConfig();
    const d = makeDashDrawer({ bird: env.bird, rivals: cfg.hosts.map((h) => atlasFor(h.bird) ?? env.bird), gull: atlasFor('ribgul'), scene: env.scene, reduced: env.reduced, accent: CUP_BY_ID.gale.accent });
    return (ctx, dt) => d.draw(ctx, sim.state as RaceState, dt);
  },
  skyring: (env, sim) => {
    const d = makeSkyDrawer({ birds: [env.bird, env.team[0] ?? env.bird, env.team[1] ?? env.bird], scene: env.scene, reduced: env.reduced });
    return (ctx, dt) => d.draw(ctx, sim.state as OrbitState, dt);
  },
  flycatcher: flyDrawer,
  'beak-berry': beakDrawer,
  'berry-volley': volleyDrawer,
  'kingfisher-dive': kingfisherDrawer, 'glacier-glide': glacierDrawer, 'stork-stack': storkDrawer, 'feather-pop': featherDrawer,
  drumline: drumDrawer,
  'pigeon-post': (env, sim) => {
    const d = makeDashDrawer({ bird: env.bird, rivals: [], gull: atlasFor('rocpig'), scene: env.scene, reduced: env.reduced, accent: CUP_BY_ID.gale.accent });
    return (ctx, dt) => d.draw(ctx, sim.state as RaceState, dt);
  },
  'thermal-ladder': thermalDrawer,
  stoop: stoopDrawer,
  'dawn-chorus': dawnDrawer,
  'courtship-stage': courtDrawer,
  murmuration: murmDrawer,
  'night-watch': nightDrawer,
  'plumage-pairs': pairsDrawer,
  'hawk-eye': hawkDrawer,
  'echo-chase': echoDrawer,
  'hover-sip': hoverDrawer,
  'sky-joust': joustDrawer,
  'aviary-relay': (env, sim) => relayDrawer(env, sim, legDrawer),
  'champions-gauntlet': (env, sim) => relayDrawer(env, sim, legDrawer),
};
function legDrawer(id: string, env: DrawEnv, sim: Sim<any>): Drawer | null { const m = DRAWERS[id as GameId]; return m ? m(env, sim) : null; }
