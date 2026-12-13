// Glacier Glide (v1.66, Waterside Cup): belly-slide down a glacier in three lanes. Tap the left or right half (or
// swipe) to change lanes; dodge cracks and snowdrifts, scoop up fish. The slope speeds up the longer you go. A bump
// slows you down and ends your streak (a Second Wind shrugs it off).
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, hudOf, judge, lapses, pace, press, rawRun, say, tick, win, type Base, type GameDef } from '../sim';
import { between, makeRng } from '../rng';

export const LANES = [96, 180, 264], BIRD_Y = 392;
export type ThingKind = 'fish' | 'goldfish' | 'crack' | 'drift';
export interface Thing { id: number; kind: ThingKind; lane: number; y: number; done: boolean }
export interface GlideState extends Base {
  lane: number; x: number; speed: number; things: Thing[]; nextRow: number; dist: number;
  fish: number; bumps: number; stun: number; shrug: number;
}
const ROW_GAP = 170;   // px between obstacle rows at base speed
const H = 480;

function create(setup: SimSetup): Sim<GlideState> {
  const r = makeRng(setup.seed);
  const sp = pace(setup), w = win(setup), d = dense(setup);
  const st: GlideState = { ...base(setup, 60), lane: 1, x: LANES[1], speed: 230 * sp, things: [], nextRow: 260, dist: 0, fish: 0, bumps: 0, stun: 0, shrug: setup.affinity ? 1 : 0 };
  let id = 1, before = 1;
  say(st, 'Tap left or right to change lanes!', 2.6);
  /** One row of the slope. At least one lane that was open in the previous row stays open, so there is always a
   *  safe line that needs no double lane change. Fish sit half a row later, in any lane (grabbing them is a choice). */
  let lastFree = [0, 1, 2];
  function row(y: number) {
    const t = st.t / st.seconds;
    const blocks = r() < 0.25 + 0.35 * t * d ? 2 : 1;
    const keep = lastFree[Math.floor(r() * lastFree.length)];
    const others = [0, 1, 2].filter((l) => l !== keep).sort(() => r() - 0.5);
    const blocked = others.slice(0, blocks);
    for (const lane of blocked) st.things.push({ id: id++, kind: r() < 0.55 ? 'crack' : 'drift', lane, y, done: false });
    lastFree = [0, 1, 2].filter((l) => !blocked.includes(l));
    if (r() < 0.85) st.things.push({ id: id++, kind: r() < 0.08 ? 'goldfish' : 'fish', lane: Math.floor(r() * 3), y: y - ROW_GAP * 0.5, done: false });
  }
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    // lane changes: a touch on the left or right half moves at once; if that touch turns out to be a swipe, the
    // swipe's direction wins (counted from the lane you were in when you touched)
    if (inp.justDown) { before = st.lane; st.lane = Math.max(0, Math.min(2, st.lane + (inp.x < 0.5 ? -1 : 1))); }
    if (inp.swipe === 'left' || inp.swipe === 'right') st.lane = Math.max(0, Math.min(2, before + (inp.swipe === 'left' ? -1 : 1)));
    st.x += (LANES[st.lane] - st.x) * Math.min(1, dt * 22);
    const target = 230 * sp * (1 + 0.6 * (st.t / st.seconds));
    st.stun = Math.max(0, st.stun - dt);
    st.speed += ((st.stun > 0 ? target * 0.55 : target) - st.speed) * Math.min(1, dt * 2);
    const dy = st.speed * dt; st.dist += dy;
    st.nextRow -= dy;
    if (st.nextRow <= 0 && st.t < st.seconds - 1.2) { row(-30); st.nextRow = ROW_GAP * between(r, 0.85, 1.15) / Math.sqrt(d); }
    for (const t of st.things) {
      if (t.done) continue;
      t.y += dy;
      if (t.y > H + 30) { t.done = true; continue; }
      // the bird's body: the lane it's sliding in, near its y
      if (Math.abs(t.y - BIRD_Y) < 22 && Math.abs(LANES[t.lane] - st.x) < 28) {
        t.done = true;
        if (t.kind === 'fish' || t.kind === 'goldfish') {
          st.fish++;
          judge(st, Math.abs(LANES[t.lane] - st.x) < 12 ? 'perfect' : 'good', t.kind === 'goldfish' ? { perfect: 90, good: 60 } : { perfect: 24, good: 16 }, LANES[t.lane], BIRD_Y - 30, t.kind === 'goldfish' ? 'GOLD FISH!' : undefined);
        } else if (st.shrug > 0) { st.shrug--; st.fx.push({ k: 'token', x: st.x, y: BIRD_Y - 30, text: 'SHRUGGED OFF' }); }
        else {
          st.bumps++; st.stun = 0.9; st.raw = Math.max(0, st.raw - 15);   // a bump costs a little as well as the streak
          judge(st, 'miss', { perfect: 0, good: 0 }, st.x, BIRD_Y - 30, t.kind === 'crack' ? 'CRACK!' : 'POOF! SNOWDRIFT');
        }
      }
    }
    // distance pays a little too, so a clean run that misses fish still counts
    st.raw += dy * 0.02;
    if (st.things.length > 60) st.things = st.things.filter((t) => !t.done);
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: `Fish ${st.fish} · bumps ${st.bumps}` }),
    result: () => rawRun(st, st.bumps === 0, [
      { label: 'Fish scooped', value: String(st.fish) }, { label: 'Bumps', value: String(st.bumps) }, { label: 'Distance', value: `${Math.round(st.dist / 10)} m` },
    ]),
  };
}

export const def: GameDef<GlideState> = {
  create,
  factor: 0.8,   // a flawless line through every fish is far beyond a person
  // the bot goes for the nearest reachable fish, steering clear of obstacles close enough to matter; a better player
  // looks further ahead and reacts faster, a novice sometimes picks a lane on a hunch
  bot: (p, r) => {
    const away = lapses(p, r); let wait = 0;
    return (st, dt) => {
      if (away(dt)) return NO_INPUT;
      wait -= dt; if (wait > 0) return NO_INPUT;
      const see = 160 + 260 * Math.max(0, 1 - p.err * 4);
      const value = (lane: number) => {
        const moveT = p.react + 0.12 * Math.abs(lane - st.lane);           // time to get there
        const danger = st.things.some((t) => !t.done && (t.kind === 'crack' || t.kind === 'drift') && t.y < BIRD_Y + 26 && t.y > BIRD_Y - 40 - st.speed * (moveT + 0.35)
          && (t.lane === lane || (Math.min(lane, st.lane) < t.lane && t.lane < Math.max(lane, st.lane) && t.y > BIRD_Y - 40 - st.speed * moveT)));
        let v = danger ? -1000 : 0;
        for (const t of st.things) if (!t.done && t.lane === lane && (t.kind === 'fish' || t.kind === 'goldfish') && t.y < BIRD_Y + 10 && t.y > BIRD_Y - see && t.y < BIRD_Y - st.speed * moveT * 0.6)
          v += (t.kind === 'goldfish' ? 60 : 20) * (1 - (BIRD_Y - t.y) / see);
        return v - Math.abs(lane - st.lane) * 2;
      };
      let best = [0, 1, 2].sort((a, b) => value(b) - value(a))[0];
      if (r() < p.err * 0.5) best = Math.floor(r() * 3);
      if (best === st.lane) return NO_INPUT;
      wait = p.react * 1.2 + between(r, 0, p.react * 0.6);
      return press(best < st.lane ? 0.25 : 0.75, 0.6);
    };
  },
};
