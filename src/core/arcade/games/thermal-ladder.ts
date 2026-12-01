// Thermal Ladder: climb a pine ridge on rising air. Drag to steer, tap to flap (it tires you). Inside a thermal you
// climb for free; the centre lifts hardest. Storm clouds sap stamina. Checkpoints every 600 m of height.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, hudOf, lapses, pace, rawRun, say, tick, type Base, type GameDef } from '../sim';
import { between, clamp, makeRng } from '../rng';
import { levelRamp } from '../scoring';

export interface Thermal { x: number; vx: number; w: number; a0: number; a1: number }
export interface Cloud { x: number; a: number; w: number; h: number; hit: boolean }
export interface Seed { x: number; a: number; got: boolean }
export interface ThermalState extends Base {
  x: number; alt: number; vy: number; aim: number; stamina: number; thermals: Thermal[]; clouds: Cloud[]; seeds: Seed[];
  checkpoints: number; centre: number; inLift: number; clips: number; got: number; out: boolean;
}
export const BIRD_Y = 330, CHECK = 600;

function create(setup: SimSetup): Sim<ThermalState> {
  const r = makeRng(setup.seed);
  const b = base(setup, 60);
  const sp = pace(setup), d = dense(setup), k = levelRamp(setup.level);
  const drift = [10, 25, 40][setup.difficulty === 'rookie' ? 0 : setup.difficulty === 'pro' ? 1 : 2] * (1 + 0.3 * k);
  const drain = [3, 5, 7][setup.difficulty === 'rookie' ? 0 : setup.difficulty === 'pro' ? 1 : 2] * (1 + 0.2 * k);
  const lift = 95 * (setup.affinity ? 1.15 : 1);
  const st: ThermalState = { ...b, x: 180, alt: 0, vy: 0, aim: 180, stamina: 100 + (setup.tokens > 0 ? 15 * setup.tokens : 0), thermals: [], clouds: [], seeds: [],
    checkpoints: 0, centre: 0, inLift: 0, clips: 0, got: 0, out: false };
  // thermals overlap in height so there is always a next one to reach
  for (let a = -80, i = 0; a < 6000; a += between(r, 200, 270), i++) {
    st.thermals.push({ x: between(r, 60, 300), vx: (r() < 0.5 ? -1 : 1) * drift * between(r, 0.7, 1.2), w: between(r, 66, 90) / Math.sqrt(sp), a0: a, a1: a + between(r, 380, 520) });
  }
  for (let a = 260; a < 6000; a += between(r, 150, 260) / d) st.clouds.push({ x: between(r, 20, 340), a, w: between(r, 60, 90), h: 34, hit: false });
  for (let a = 120; a < 6000; a += between(r, 110, 170)) st.seeds.push({ x: between(r, 40, 320), a, got: false });
  const tx = (t: Thermal) => { let x = t.x + t.vx * st.t; x = ((x - 40) % 560 + 560) % 560; return x > 280 ? 600 - x : x + 40; }; // bounce between 40 and 320
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt, st.t >= st.seconds || st.out)) return;
    if (inp.down) st.aim = clamp(inp.x * 360, 20, 340);
    st.x += clamp(st.aim - st.x, -240 * dt, 240 * dt);
    if (inp.justDown && st.stamina > 0) { st.vy = Math.max(st.vy, 110); st.stamina -= 4; st.fx.push({ k: 'flap', x: st.x, y: BIRD_Y }); }
    let up = 0, inside = false;
    for (const t of st.thermals) {
      if (st.alt < t.a0 || st.alt > t.a1) continue;
      const dx = Math.abs(st.x - tx(t));
      if (dx < t.w / 2) { inside = true; up = Math.max(up, lift * Math.pow(1 - dx / (t.w / 2), 1.6) + 5); if (dx < t.w / 8) { st.centre += dt; st.raw += 15 * dt; } }
    }
    st.inLift = inside ? st.inLift + dt : 0;
    st.vy += ((inside ? up : -45) - st.vy) * Math.min(1, dt * 2.5);
    st.alt = Math.max(0, st.alt + st.vy * dt);
    st.stamina = clamp(st.stamina + (inside ? 5 : -drain) * dt, 0, 130);
    if (st.stamina <= 0) { st.out = true; say(st, 'Tired wings: gliding to a ledge.'); st.fx.push({ k: 'big', x: st.x, y: BIRD_Y, text: 'REST' }); }
    for (const c of st.clouds) if (!c.hit && Math.abs(c.a - st.alt) < c.h / 2 + 6 && Math.abs(c.x - st.x) < c.w / 2 + 6) {
      c.hit = true; st.clips++; st.stamina -= 15; st.raw = Math.max(0, st.raw - 40);
      if (st.tokens > 0) { st.tokens--; st.saved++; st.stamina += 15; st.raw += 40; st.fx.push({ k: 'token', x: st.x, y: BIRD_Y }); }
      else { st.combo = 0; st.misses++; st.fx.push({ k: 'bump', x: st.x, y: BIRD_Y, text: 'STORM' }); }
    }
    for (const s of st.seeds) if (!s.got && Math.abs(s.a - st.alt) < 14 && Math.abs(s.x - st.x) < 16) { s.got = true; st.got++; st.raw += 20; st.combo++; st.maxCombo = Math.max(st.maxCombo, st.combo); st.fx.push({ k: 'pick', x: s.x, y: BIRD_Y, text: '+20' }); }
    while (st.alt >= (st.checkpoints + 1) * CHECK) { st.checkpoints++; st.raw += 150; st.perfects++; st.fx.push({ k: 'moment', x: 180, y: BIRD_Y - 60, text: `ALTITUDE ${st.checkpoints * CHECK} m` }); }
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => ({ ...hudOf(st, { objective: `${Math.round(st.alt)} m · stamina ${Math.round(st.stamina)}%` }), score: st.raw + st.alt / 5 }),
    result: () => {
      const run = rawRun(st, st.checkpoints >= 3 && st.stamina >= 50 && st.clips === 0, [
        { label: 'Height', value: `${Math.round(st.alt)} m` }, { label: 'Checkpoints', value: String(st.checkpoints) }, { label: 'Wind seeds', value: String(st.got) },
        { label: 'Storm clips', value: String(st.clips) }, { label: 'Time in thermal centres', value: `${Math.round(st.centre)} s` },
      ]);
      return { ...run, raw: Math.round(st.raw + st.alt / 5) };
    },
  };
}
export const thermalX = (st: ThermalState, t: Thermal) => { let x = t.x + t.vx * st.t; x = ((x - 40) % 560 + 560) % 560; return x > 280 ? 600 - x : x + 40; };

export const def: GameDef<ThermalState> = {
  create,
  factor: (s) => ({ rookie: 1.16, pro: 1.25, champion: 1.75 })[s.difficulty], // the flawless bot is cautious, most of all in Champion's fast drift
  bot: (p, r) => {
    const away = lapses(p, r); let think = 0, aim = 180;
    return (st, dt) => {
      if (away(dt)) return NO_INPUT;
      think -= dt;
      let flap = false;
      if (think <= 0) {
        think = p.react;
        // the thermal above us that we can reach soonest
        const now = st.thermals.filter((t) => st.alt >= t.a0 - 40 && st.alt < t.a1 - 30).sort((a, b) => b.a1 - a.a1);
        const t = now[0];
        if (t) aim = thermalX(st, t) + t.vx * 0.3 + between(r, -1, 1) * p.err * 260;
        const cloud = st.clouds.find((c) => !c.hit && c.a > st.alt && c.a - st.alt < 120 && Math.abs(c.x - aim) < c.w / 2 + 14);
        if (cloud && r() > p.err * 3) aim = cloud.x + (aim < cloud.x ? -1 : 1) * (cloud.w / 2 + 22);
        const seed = st.seeds.find((s) => !s.got && s.a > st.alt && s.a - st.alt < 90 && Math.abs(s.x - aim) < 30);
        if (seed && !cloud) aim = seed.x;
        flap = st.inLift === 0 && st.vy < -20 && st.stamina > 40 && r() < 0.5;
      }
      return { ...NO_INPUT, down: true, justDown: flap, x: clamp(aim, 20, 340) / 360, y: 0.6 };
    };
  },
};
