// Echo Chase: a crystal cave, almost dark. Drag up and down to steer; tap to click an echo that lights the walls for a
// moment. A faint airflow line always shows the way through. Catch moths; brush a wall and you lose speed.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, dense, hudOf, lapses, pace, rawRun, tick, type Base, type GameDef } from '../sim';
import { between, clamp, makeRng } from '../rng';
import { levelRamp } from '../scoring';

export const BX = 100, STEP = 16;
export interface Moth { x: number; y: number; got: boolean }
export interface EchoState extends Base {
  x: number; y: number; speed: number; mid: Float32Array; half: Float32Array; moths: Moth[]; echoT: number; cool: number; coolMax: number;
  bumps: number; got: number; safe: number; slow: number; length: number; echoes: number;
}
export const tunnelAt = (st: EchoState, x: number) => {
  const f = x / STEP, i = Math.max(0, Math.min(st.mid.length - 2, Math.floor(f))), k = clamp(f - i, 0, 1);
  return { mid: st.mid[i] * (1 - k) + st.mid[i + 1] * k, half: st.half[i] * (1 - k) + st.half[i + 1] * k };
};

function create(setup: SimSetup): Sim<EchoState> {
  const r = makeRng(setup.seed);
  const b = base(setup, 60);
  const sp = pace(setup), k = levelRamp(setup.level);
  const speed = 150 * sp, length = speed * b.seconds;
  const n = Math.ceil(length / STEP) + 60;
  const mid = new Float32Array(n), half = new Float32Array(n);
  const narrow = [86, 72, 60][setup.difficulty === 'rookie' ? 0 : setup.difficulty === 'pro' ? 1 : 2] * (1 - 0.15 * k);
  let y = 240, target = 240, v = 0;
  for (let i = 0; i < n; i++) {
    if (i % 14 === 0) target = between(r, 130, 350);
    v = v * 0.7 + clamp((target - y) * 0.06, -5, 5) * 0.3; y = clamp(y + v, 120, 360);
    mid[i] = y;
    half[i] = Math.max(narrow * 0.85, narrow + Math.sin(i / 9) * 14 + (i < 30 ? 60 - i * 2 : 0));
  }
  const st: EchoState = { ...b, x: 0, y: 240, speed, mid, half, moths: [], echoT: 0, cool: 0, coolMax: 1.5 * (setup.affinity ? 0.85 : 1) * (1 - setup.windowBonus * 0.5),
    bumps: 0, got: 0, safe: 0, slow: 0, length, echoes: 0 };
  for (let x = speed * 3; x < length - 100; x += between(r, 90, 170) / Math.sqrt(dense(setup))) { const t = tunnelAt(st, x); st.moths.push({ x, y: t.mid + between(r, -0.6, 0.6) * t.half, got: false }); }
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt, st.t >= st.seconds)) return;
    if (inp.down) st.y += clamp(inp.y * 480 - st.y, -300 * dt, 300 * dt);
    st.cool = Math.max(0, st.cool - dt); st.echoT += dt; st.safe = Math.max(0, st.safe - dt); st.slow = Math.max(0, st.slow - dt);
    if ((inp.tap || inp.boost) && st.cool <= 0) { st.echoT = 0; st.cool = st.coolMax; st.echoes++; st.fx.push({ k: 'boost', x: BX, y: st.y }); }
    st.x += st.speed * (st.slow > 0 ? 0.5 : 1) * dt;
    st.raw += st.speed * (st.slow > 0 ? 0.5 : 1) * dt / 10;
    const t = tunnelAt(st, st.x);
    if (Math.abs(st.y - t.mid) > t.half - 7) {
      st.y = t.mid + Math.sign(st.y - t.mid) * (t.half - 14);
      if (st.safe <= 0) {
        st.safe = 0.9;
        if (st.tokens > 0) { st.tokens--; st.saved++; st.fx.push({ k: 'token', x: BX, y: st.y }); }
        else { st.bumps++; st.misses++; st.combo = 0; st.slow = 0.6; st.raw = Math.max(0, st.raw - 40); st.fx.push({ k: 'bump', x: BX, y: st.y, text: 'ROCK!' }); }
      }
    }
    for (const m of st.moths) if (!m.got && Math.abs(m.x - st.x) < 12 && Math.abs(m.y - st.y) < 16) {
      m.got = true; st.got++; st.combo++; st.maxCombo = Math.max(st.maxCombo, st.combo); st.perfects++; st.raw += 25;
      st.fx.push({ k: 'pick', x: BX, y: m.y, text: 'MOTH +25' });
    }
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => ({ ...hudOf(st, { objective: st.cool > 0 ? `Echo recharging…` : 'Tap to ECHO' }), boost: { charges: st.cool <= 0 ? 1 : 0, max: 1, meter: 1 - st.cool / st.coolMax, active: st.echoT < 0.6, label: 'ECHO' } }),
    result: () => rawRun(st, st.bumps === 0 && st.got >= 15, [
      { label: 'Moths', value: `${st.got}/${st.moths.length}` }, { label: 'Rock brushes', value: String(st.bumps) }, { label: 'Echoes', value: String(st.echoes) },
    ]),
  };
}

export const def: GameDef<EchoState> = {
  create,
  factor: 1.05,
  bot: (p, r) => {
    const away = lapses(p, r); let aim = 240, think = 0;
    return (st, dt) => {
      if (away(dt)) return NO_INPUT;
      think -= dt;
      if (think <= 0) {
        think = p.react;
        const ahead = st.x + st.speed * (0.15 + p.react);
        const t = tunnelAt(st, ahead);
        const m = st.moths.find((mm) => !mm.got && mm.x > st.x && mm.x - st.x < 120);
        aim = (m && Math.abs(m.y - t.mid) < t.half - 20 ? m.y : t.mid) + between(r, -1, 1) * p.err * 420;
      }
      return { ...NO_INPUT, down: true, x: 0.3, y: aim / 480, tap: st.cool <= 0 && r() < 0.05 };
    };
  },
};
