// Pigeon Post: the Runner engine in courier mode. Floatier flight, three letters, mailbox pairs at every fork.
import type { SimSetup } from '../types';
import { NO_INPUT } from '../types';
import { createRace, laneAt, type RaceConfig, type RaceState } from '../engines/runner';
import type { GameDef } from '../sim';

export function postConfig(): RaceConfig {
  return { gravity: 700, flap: -1150, maxClimb: -330, maxSink: 400, boostSeconds: 1.6, boostMult: 1.35, hosts: [], taunts: [], mode: 'courier' };
}
export const createPost = (setup: SimSetup) => createRace(setup, postConfig());

export const def: GameDef<RaceState> = {
  create: createPost,
  factor: (s) => (s.difficulty === 'rookie' ? 1.14 : 1.3), // the flawless bot flies the lane safely; quick deliveries can beat it
  bot: (p, r) => {
    let lapse = 0, aim = 0, aimT = 0, pick: number | null = null;
    return (st, dt) => {
      if (lapse > 0) { lapse -= dt; return { ...NO_INPUT, down: st.held }; }
      if (r() < p.lapse * dt) lapse = 0.5;
      aimT -= dt; if (aimT <= 0) { aimT = p.react; aim = (r() * 2 - 1) * p.err * 300; }
      let target = laneAt(st.lane, st.x + st.speed * (0.12 + p.react * 0.5));
      const box = st.pickups.find((q) => q.kind === 'mail' && !q.taken && q.color === st.letter && q.x > st.x && q.x - st.x < 260);
      if (box && st.letter < 3) {
        if (pick !== box.pair) { pick = box.pair!; if (r() < p.err * 2) pick = -1; }
        const mate = st.pickups.find((q) => q.kind === 'mail' && q.pair === box.pair && q !== box)!;
        target = (pick === -1 ? mate : box).y;
      }
      target += aim;
      const down = st.y > target + 4 ? true : st.vy > 140 && st.y > target - 20;
      return { ...NO_INPUT, down, boost: st.charges > 0 && st.boostT <= 0 && r() < 0.3 };
    };
  },
};
