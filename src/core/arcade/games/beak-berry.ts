// Beak & Berry: food tumbles down; slide your bird under the food its beak can eat. The beak changes every few
// seconds (seed cracker → nectar sipper → worm prober → berry picker). Wrong food breaks your streak.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, hudOf, judge, lapses, pace, rawRun, say, tick, win, type Base, type GameDef } from '../sim';
import { between, makeRng } from '../rng';

export type Food = 'seed' | 'nectar' | 'worm' | 'berry';
export const BEAKS: { food: Food; name: string }[] = [
  { food: 'seed', name: 'SEED CRACKER' }, { food: 'nectar', name: 'NECTAR SIPPER' }, { food: 'worm', name: 'WORM PROBER' }, { food: 'berry', name: 'BERRY PICKER' },
];
export interface Item { id: number; x: number; y: number; food: Food; vy: number; done: boolean }
export interface BeakState extends Base { bx: number; items: Item[]; beak: number; nextBeak: number; spawnT: number; right: number; wrong: number; reach: number; forgive: number }
export const CATCH_Y = 410;

function create(setup: SimSetup): Sim<BeakState> {
  const r = makeRng(setup.seed);
  const b = base(setup, 60);
  const sp = pace(setup), d = dense(setup), w = win(setup);
  const st: BeakState = { ...b, bx: 180, items: [], beak: 0, nextBeak: 11, spawnT: 1.2, right: 0, wrong: 0, reach: 17 * Math.min(1.4, w), forgive: setup.affinity ? 1 : 0 };
  let id = 1;
  const order = [0, 1, 2, 3].sort(() => r() - 0.5);
  st.beak = order[0];
  say(st, `Your beak: ${BEAKS[st.beak].name}`, 2.5);
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt)) return;
    if (inp.down) { const tx = inp.x * 360; st.bx += Math.max(-380 * dt, Math.min(380 * dt, tx - st.bx)); }
    st.bx = Math.max(24, Math.min(336, st.bx));
    if (st.t >= st.nextBeak && st.t < st.seconds - 4) {
      st.beak = order[(order.indexOf(st.beak) + 1) % 4]; st.nextBeak += 11;
      say(st, `Beak swap! Now a ${BEAKS[st.beak].name}`, 2.2); st.fx.push({ k: 'big', x: st.bx, y: CATCH_Y - 40, text: 'BEAK SWAP' });
    }
    st.spawnT -= dt;
    if (st.spawnT <= 0 && st.t < st.seconds - 2) {
      st.spawnT = between(r, 0.3, 0.62) / (sp * d);
      const right = r() < 0.42;
      const others = BEAKS.map((x) => x.food).filter((f) => f !== BEAKS[st.beak].food);
      // never drop a wrong item right on top of a right one that lands at the same moment
      st.items.push({ id: id++, x: between(r, 30, 330), y: -20, food: right ? BEAKS[st.beak].food : others[Math.floor(r() * 3)], vy: 190 * sp * between(r, 0.85, 1.25), done: false });
    }
    for (const it of st.items) {
      if (it.done) continue;
      it.y += it.vy * dt;
      if (it.y >= CATCH_Y - 6 && it.y <= CATCH_Y + 10 && Math.abs(it.x - st.bx) < st.reach) {
        it.done = true;
        if (it.food === BEAKS[st.beak].food) { st.right++; judge(st, Math.abs(it.x - st.bx) < st.reach * 0.35 ? 'perfect' : 'good', { perfect: 50, good: 18 }, it.x, it.y, it.food === 'nectar' ? 'SIP!' : 'YUM!'); }
        else if (st.forgive > 0) { st.forgive--; st.fx.push({ k: 'token', x: it.x, y: it.y, text: 'CLEVER BIRD' }); }
        else { st.wrong++; judge(st, 'miss', { perfect: 0, good: 0 }, it.x, it.y, 'WRONG BEAK'); }
      } else if (it.y > CATCH_Y + 30) { it.done = true; if (it.food === BEAKS[st.beak].food) st.combo = 0; }
    }
    if (st.items.length > 40) st.items = st.items.filter((x) => !x.done);
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: `Beak: ${BEAKS[st.beak].name} · eats ${BEAKS[st.beak].food}` }),
    result: () => rawRun(st, st.right >= 30 && st.wrong === 0, [
      { label: 'Right food', value: String(st.right) }, { label: 'Wrong food', value: String(st.wrong) },
      { label: 'Longest streak', value: String(st.maxCombo) }, { label: 'Perfect catches', value: String(st.perfects) },
    ]),
  };
}

export const def: GameDef<BeakState> = {
  create,
  bot: (p, r) => {
    const away = lapses(p, r); let aim = 180, think = 0;
    return (st, dt) => {
      if (away(dt)) return NO_INPUT;
      think -= dt;
      if (think <= 0) {
        think = p.react;
        const want = BEAKS[st.beak].food;
        const ok = st.items.filter((i) => !i.done && i.food === want && i.y < CATCH_Y).sort((a, b) => (CATCH_Y - a.y) / a.vy - (CATCH_Y - b.y) / b.vy);
        const reachable = ok.find((i) => Math.abs(i.x - st.bx) / 380 < (CATCH_Y - i.y) / i.vy + 0.05);
        aim = reachable ? reachable.x + between(r, -1, 1) * p.err * 160 : aim;
        // dodge a wrong item landing where we stand
        const bad = st.items.find((i) => !i.done && i.food !== want && i.y > CATCH_Y - 80 && i.y < CATCH_Y && Math.abs(i.x - aim) < st.reach + 4);
        if (bad && r() > p.err * 3) aim = bad.x + (aim > bad.x ? 1 : -1) * (st.reach + 12);
      }
      return { ...NO_INPUT, down: true, x: aim / 360, y: 0.85 };
    };
  },
};
