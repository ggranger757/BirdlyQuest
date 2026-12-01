// Windward Dash: the Gale Cup flagship. Rules live in the Runner engine; this file supplies the race setup.
import type { SimSetup } from '../types';
import { createRace, type RaceConfig } from '../engines/runner';
import { CUP_BY_ID } from '../cups';

export function dashConfig(): RaceConfig {
  const cup = CUP_BY_ID.gale;
  return {
    gravity: 900, flap: -1500, maxClimb: -420, maxSink: 520, boostSeconds: 2, boostMult: 1.45,
    hosts: [cup.host, cup.rivals[0], cup.rivals[1]].map((h) => ({ name: h.name, face: h.face, bird: h.bird })),
    taunts: ['Feel that tailwind?', 'Still in my wake!', 'Home stretch, matey!'],
  };
}
export const createDash = (setup: SimSetup) => createRace(setup, dashConfig());
