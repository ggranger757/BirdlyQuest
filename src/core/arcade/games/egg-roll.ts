// Egg Roll: a long branch, a gusty morning and one precious egg. Tap left or right to nudge it along and bring it
// to rest in the nest at the far end. Too fast and it bounces back; off the end and it drops into soft moss (no harm).
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, hudOf, judge, lapses, pace, press, rawRun, tick, win, type Base, type GameDef } from '../sim';
import { between, makeRng } from '../rng';

export const BRANCH = { x0: 28, x1: 332, y: 300 }, NEST = { x0: 284, x1: 328 };
export interface EggState extends Base {
  x: number; v: number; spin: number; wind: number; windT: number; tilt: number; eggs: number; home: number; soft: number; drops: number;
  fluff: { x: number; got: boolean }[]; settle: number; respawn: number; nudge: number;
}

function create(setup: SimSetup): Sim<EggState> {
  const r = makeRng(setup.seed);
  const b = base(setup, 60);
  const sp = pace(setup), d = dense(setup), w = win(setup);
  const calm = setup.affinity ? 0.75 : 1;
  const st: EggState = { ...b, x: 46, v: 0, spin: 0, wind: 0, windT: 2, tilt: 0, eggs: 1, home: 0, soft: 0, drops: 0, fluff: [], settle: 0, respawn: 0, nudge: 0 };
  const lay = () => { st.fluff = Array.from({ length: 5 }, (_, i) => ({ x: 80 + i * 42 + between(r, -8, 8), got: false })); };
  lay();
  const softV = 9 * Math.min(1.5, w), homeV = 24 * Math.min(1.4, w);
  let eggStart = 0;
  function newEgg() { st.x = 46; st.v = 0; st.eggs++; st.settle = 0; eggStart = st.t; lay(); }
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    if (st.respawn > 0) { st.respawn -= dt; if (st.respawn <= 0) newEgg(); return; }
    st.windT -= dt;
    if (st.windT <= 0) { st.windT = between(r, 1.6, 3.2) / sp; st.wind = between(r, -1, 1) * 70 * d * sp * calm; }
    st.tilt = Math.sin(st.t * 0.9) * 0.6 + st.wind / 60;
    st.nudge = Math.max(0, st.nudge - dt);
    if (inp.justDown) { st.v += (inp.side === 'left' ? -1 : 1) * 38; st.nudge = 0.15; st.fx.push({ k: 'tick', x: st.x, y: BRANCH.y }); }
    st.v += (st.wind + st.tilt * 20) * dt;
    st.v *= 1 - 0.32 * dt;
    st.x += st.v * dt; st.spin += st.v * dt / 9;
    for (const f of st.fluff) if (!f.got && Math.abs(f.x - st.x) < 9) { f.got = true; st.raw += 15; st.fx.push({ k: 'pick', x: f.x, y: BRANCH.y - 12, text: '+15' }); }
    if (st.x >= NEST.x0 && st.x <= NEST.x1) {
      if (Math.abs(st.v) > homeV * 1.6) { st.v = -st.v * 0.45; st.fx.push({ k: 'bump', x: st.x, y: BRANCH.y, text: 'TOO FAST' }); st.combo = 0; }
      else if (Math.abs(st.v) < homeV) {
        st.settle += dt;
        if (st.settle > 0.35) {
          const j = Math.abs(st.v) < softV ? 'perfect' : 'good';
          if (j === 'perfect') st.soft++;
          st.home++;
          judge(st, j, { perfect: 240, good: 90 }, st.x, BRANCH.y - 20, j === 'perfect' ? 'ON THE FLUFF!' : 'HOME!');
          const quick = Math.max(0, Math.round(240 - (st.t - eggStart) * 26)); // a quick, steady roll is worth more
          if (quick) { st.raw += quick; st.fx.push({ k: 'pick', x: st.x, y: BRANCH.y - 40, text: `+${quick} QUICK` }); }
          st.respawn = 0.8;
        }
      } else st.settle = 0;
    } else st.settle = 0;
    if (st.x < BRANCH.x0 || st.x > BRANCH.x1) {
      st.drops++; judge(st, 'miss', { perfect: 0, good: 0 }, Math.max(BRANCH.x0, Math.min(BRANCH.x1, st.x)), BRANCH.y + 30, 'INTO THE MOSS');
      st.respawn = 1;
    }
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: `Egg ${st.eggs} · ${st.home} home` }),
    result: () => rawRun(st, st.home >= 3 && st.soft >= st.home && st.drops === 0, [
      { label: 'Eggs home', value: String(st.home) }, { label: 'Soft landings', value: String(st.soft) },
      { label: 'Dropped in the moss', value: String(st.drops) }, { label: 'Fluff', value: String(st.fluff.filter((f) => f.got).length) },
    ]),
  };
}

export const def: GameDef<EggState> = {
  create,
  factor: (s) => (s.difficulty === 'rookie' ? 1.16 : 1.1), // the flawless bot rolls carefully; strong players can beat it, so the ceiling sits a bit higher
  bot: (p, r) => {
    const away = lapses(p, r); let cd = 0;
    return (st, dt) => {
      cd -= dt;
      if (away(dt) || cd > 0 || st.respawn > 0) return NO_INPUT;
      const target = (NEST.x0 + NEST.x1) / 2;
      const want = Math.max(-25, Math.min(75, (target - st.x) * 0.6));
      const seen = st.v + between(r, -1, 1) * p.err * 220;
      if (seen < want - 16) { cd = p.react; return press(0.8, 0.5); }
      if (seen > want + 16) { cd = p.react; return press(0.2, 0.5); }
      return NO_INPUT;
    };
  },
};
