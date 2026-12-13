// Stoop: three dives from a sea cliff. Hold to tuck (faster, heavier steering), let go to flare (slower, sharper).
// Slip through ring centres on the way down, then tap as the fish leaps at the bottom.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, diffIndex, hudOf, judge, lapses, pace, press, rawRun, say, tick, win, type Base, type GameDef } from '../sim';
import { between, clamp, makeRng } from '../rng';

export interface Ring { y: number; x0: number; sway: number; phase: number; r: number; judged: boolean }
export interface StoopState extends Base {
  dive: number; dives: number; depth: number; x: number; aim: number; v: number; tuck: boolean; rings: Ring[];
  phase: 'dive' | 'fish' | 'rise'; phaseT: number; fishW: number; fishes: number; perfectDives: number; ringPerfectThisDive: number; top: number;
}
export const BIRD_Y = 150, DIVE = 2300;
const FISH_AT = 0.75;

function create(setup: SimSetup): Sim<StoopState> {
  const r = makeRng(setup.seed);
  const di = diffIndex(setup), w = win(setup) * (setup.affinity ? 1.1 : 1), sp = pace(setup);
  const b = base(setup, 999);
  const st: StoopState = { ...b, dive: 0, dives: [5, 8, 8][di],   /* v1.65: 3 dives (~22 s) felt over too soon */ depth: 0, x: 180, aim: 180, v: 200, tuck: false, rings: [], phase: 'dive', phaseT: 0,
    fishW: [0.25, 0.175, 0.11][di] * w, fishes: 0, perfectDives: 0, ringPerfectThisDive: 0, top: 0 };
  const gates = [5, 6, 8][di], radius = [60, 45, 34][di], sway = [20, 40, 65][di];
  const lay = () => {
    st.rings = Array.from({ length: gates }, (_, i) => ({ y: 360 + (i + 0.5) * ((DIVE - 520) / gates), x0: between(r, 90, 270), sway: sway * sp * (1 + Math.min(st.dive, 5) * 0.14), phase: r() * 6.3, r: radius * Math.min(1.35, w), judged: false }));
  };
  lay();
  const ringX = (g: Ring) => g.x0 + Math.sin(st.t * 1.6 + g.phase) * g.sway;
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt, st.dive >= st.dives)) return;
    st.phaseT += dt;
    if (st.phase === 'dive') {
      if (inp.down) st.aim = clamp(inp.x * 360, 20, 340);
      st.tuck = inp.down;
      const vmax = (st.tuck ? 560 : 260) * sp * (1 + Math.min(st.dive, 5) * 0.08);
      st.v += (vmax - st.v) * Math.min(1, dt * (st.tuck ? 1.2 : 2.5));
      st.x += clamp(st.aim - st.x, -(st.tuck ? 105 : 330) * dt, (st.tuck ? 105 : 330) * dt);
      st.depth += st.v * dt;
      st.top = Math.max(st.top, st.v);
      for (const g of st.rings) {
        if (g.judged || st.depth < g.y) continue;
        g.judged = true;
        const dx = Math.abs(st.x - ringX(g)), sy = BIRD_Y;
        const j = judge(st, dx <= g.r * 0.35 ? 'perfect' : dx <= g.r ? 'good' : 'miss', { perfect: 100, good: 35 }, st.x, sy);
        if (j === 'perfect') st.ringPerfectThisDive++;
      }
      if (st.depth >= DIVE) {
        st.raw += Math.round(st.v / 8); st.fx.push({ k: 'pick', x: st.x, y: BIRD_Y + 30, text: `SPEED +${Math.round(st.v / 8)}` });
        st.phase = 'fish'; st.phaseT = 0; say(st, 'The fish leaps… now!', 1.2);
      }
    } else if (st.phase === 'fish') {
      if (inp.justDown) {
        const e = Math.abs(st.phaseT - FISH_AT);
        if (e <= st.fishW / 2) { st.fishes++; judge(st, e <= st.fishW / 4 ? 'perfect' : 'good', { perfect: 200, good: 110 }, 180, 380, 'CAUGHT!'); }
        else if (e <= st.fishW) { st.raw += 50; st.fx.push({ k: 'good', x: 180, y: 380, text: 'SO CLOSE +50' }); }
        else judge(st, 'miss', { perfect: 0, good: 0 }, 180, 380, 'SPLASH');
        st.phase = 'rise'; st.phaseT = 0;
      } else if (st.phaseT > FISH_AT + st.fishW + 0.25) { judge(st, 'miss', { perfect: 0, good: 0 }, 180, 380, 'SPLASH'); st.phase = 'rise'; st.phaseT = 0; }
    } else if (st.phaseT > 1.1) {
      if (st.ringPerfectThisDive >= 3) st.perfectDives++;
      st.dive++; st.ringPerfectThisDive = 0;
      if (st.dive < st.dives) { st.depth = 0; st.v = 200; st.phase = 'dive'; st.phaseT = 0; lay(); say(st, `Dive ${st.dive + 1}: faster now.`, 1.4); }
    }
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => ({ ...hudOf(st, { objective: `Dive ${Math.min(st.dives, st.dive + 1)}/${st.dives} · ${st.tuck ? 'TUCKED' : 'flared'}` }), progress: clamp((st.dive + st.depth / DIVE) / st.dives, 0, 1) }),
    result: () => rawRun(st, st.perfectDives >= st.dives && st.fishes >= st.dives, [
      { label: 'Fish caught', value: `${st.fishes}/${st.dives}` }, { label: 'Perfect / good / miss rings', value: `${st.perfects - st.fishes} / ${st.goods} / ${st.misses}` },
      { label: 'Top speed', value: `${Math.round(st.top)} px/s` }, { label: 'Longest combo', value: String(st.maxCombo) },
    ]),
  };
}
export const ringXAt = (st: StoopState, g: Ring) => g.x0 + Math.sin(st.t * 1.6 + g.phase) * g.sway;

export const def: GameDef<StoopState> = {
  create,
  factor: 1.22,
  bot: (p, r) => {
    const away = lapses(p, r); let think = 0, aim = 180, fishAt = -1, flip = false;
    return (st, dt) => {
      if (st.phase === 'fish') {
        if (fishAt < 0) fishAt = FISH_AT + between(r, -1, 1) * p.err * 1.4;
        if (st.phaseT < fishAt && st.phaseT + dt >= fishAt) return press(0.5, 0.8);
        return NO_INPUT;
      }
      fishAt = -1;
      if (st.phase !== 'dive') return NO_INPUT;
      const off = away(dt);
      think -= dt;
      const next = st.rings.find((g) => !g.judged);
      if (think <= 0 && next) {
        think = p.react;
        const tLeft = (next.y - st.depth) / Math.max(100, st.v);
        aim = ringXAt({ ...st, t: st.t + tLeft } as StoopState, next) + between(r, -1, 1) * p.err * 240;
      }
      if (off) return NO_INPUT;
      // far from the line: touch to set the aim, then let go to flare and turn sharply; close: stay tucked for speed
      flip = !flip;
      if (Math.abs(aim - st.x) > 18 && flip) return NO_INPUT;
      return { ...NO_INPUT, down: true, x: aim / 360, y: 0.5 };
    };
  },
};
