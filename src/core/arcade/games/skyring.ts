// Skyring: the Chorus Cup flagship. Rules live in the Orbit engine.
import type { SimSetup } from '../types';
import { createOrbit } from '../engines/orbit';

export const createSkyring = (setup: SimSetup) => createOrbit(setup);
