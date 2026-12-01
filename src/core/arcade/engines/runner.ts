// Runner engine (race mode): auto-scrolling flight, hold to climb / let go to glide, a seeded course built around a
// guaranteed safe lane, pickups, a boost meter, near-misses and three rival birds that follow the lane.
// Pure and headless: no DOM, no clock, no Math.random. The canvas drawer reads `state` and drains `state.fx`.
import type { Difficulty, HudModel, InputFrame, RawRun, Sim, SimSetup } from '../types';
import { between, clamp, makeRng, pick, type Rng } from '../rng';
import { levelRamp } from '../scoring';

export const VIEW = { w: 360, h: 480 } as const;
export const BIRD_X = 108;          // the bird flies at 30% of the width
export const TOP = 28, BOTTOM = 452; // playfield
const STEP = 20;                      // lane sample spacing (px)

export type ObKind = 'stack' | 'cliff' | 'buoy' | 'kite' | 'wire' | 'gull' | 'chimney';
export interface Obstacle { kind: ObKind; x: number; y: number; w: number; h: number; amp?: number; phase?: number; vx?: number; x0?: number; near?: boolean; hit?: boolean }
export type PickKind = 'feather' | 'ring' | 'gate' | 'mail';
export interface Pickup { kind: PickKind; x: number; y: number; taken?: boolean; edge?: boolean; color?: number; pair?: number }
export const LETTER_COLORS = ['#e0483a', '#4fa7e3', '#8db80f'] as const;
export const LETTER_NAMES = ['RED', 'BLUE', 'GREEN'] as const;
export interface Racer { name: string; face?: string; bird: string; x: number; off: number; target: number; finished: number | null }
export type Fx = { k: 'feather' | 'ring' | 'gate' | 'gate-edge' | 'near' | 'bump' | 'token' | 'bounce' | 'boost' | 'finish' | 'flap' | 'charge'; x: number; y: number };
export type SectionKind = 'open' | 'stacks' | 'tunnel' | 'canyon' | 'wires' | 'reward';

export interface RaceConfig {
  gravity: number; flap: number; maxClimb: number; maxSink: number;
  boostSeconds: number; boostMult: number;
  hosts: { name: string; face?: string; bird: string }[]; // host first, then two rivals
  taunts: string[];
  mode?: 'race' | 'courier'; // courier: no rivals; deliver letters through mailboxes of the right colour
}

export const RACE_TABLE: Record<Difficulty, { seconds: number; gap: number; moving: number; charges: number; slope: number; rivals: [number, number, number] }> = {
  // rivals: finish time offsets (s) vs. a clean, boost-free run. Negative = faster than you without boosts.
  rookie: { seconds: 60, gap: 220, moving: 0.2, charges: 3, slope: 0.32, rivals: [-2.2, -0.8, 1.2] },
  pro: { seconds: 75, gap: 170, moving: 0.45, charges: 2, slope: 0.42, rivals: [-3.6, -1.8, 0.6] },
  champion: { seconds: 90, gap: 135, moving: 0.7, charges: 1, slope: 0.5, rivals: [-5.0, -2.8, -0.4] },
};

/** The course table for a difficulty at a trainer level: up to 12% faster, 15% narrower gaps, more moving
 *  hazards, steeper lines and rivals 1.5 s quicker by Lv50. */
export function raceTable(d: Difficulty, level = 1) {
  const t = RACE_TABLE[d], k = levelRamp(level);
  return { ...t, gap: Math.round(t.gap * (1 - 0.15 * k)), moving: Math.min(0.9, t.moving + 0.2 * k), slope: t.slope * (1 + 0.2 * k),
    rivals: t.rivals.map((r) => r - 1.5 * k) as [number, number, number], speed: 1 + 0.12 * k, density: 1 + 0.25 * k };
}

export interface RaceState {
  t: number; x: number; y: number; vy: number; held: boolean; speed: number; nominal: number; length: number;
  lane: Float32Array; obstacles: Obstacle[]; pickups: Pickup[]; sections: { kind: SectionKind; x: number }[];
  charges: number; maxCharges: number; meter: number; boostT: number; burstT: number;
  tumbleT: number; safeT: number; tokens: number; bounceCd: number;
  feathers: number; feathersTotal: number; rings: number; gatesC: number; gatesE: number; gatesTotal: number; ringsTotal: number;
  near: number; bumps: number; bounces: number; saved: number;
  racers: Racer[]; place: number | null; finishT: number | null; outro: number; topSpeed: number;
  fx: Fx[]; line: string | null; lineT: number; tauntsSaid: number;
  ghost: number[]; ghostT: number; hitW: number; hitH: number; tilt: number; gap: number;
  courier: boolean; letter: number; delivered: number; wrong: number; deliveredT: number | null; stamps: number;
}

// ─── course generation ───
function buildLane(r: Rng, length: number, slope: number): Float32Array {
  const n = Math.ceil(length / STEP) + 60;
  const lane = new Float32Array(n);
  let y = (TOP + BOTTOM) / 2, target = y, v = 0;
  for (let i = 0; i < n; i++) {
    if (i % 12 === 0) target = between(r, 110, 390);
    const want = clamp((target - y) * 0.08, -slope * STEP, slope * STEP);
    v = v * 0.6 + want * 0.4;
    y = clamp(y + v, 100, 400);
    lane[i] = y;
  }
  return lane;
}
export const laneAt = (lane: Float32Array, x: number) => {
  const f = x / STEP, i = Math.max(0, Math.min(lane.length - 2, Math.floor(f))), k = clamp(f - i, 0, 1);
  return lane[i] * (1 - k) + lane[i + 1] * k;
};
function laneSpan(lane: Float32Array, x0: number, x1: number): [number, number] {
  let lo = Infinity, hi = -Infinity;
  for (let x = x0; x <= x1 + STEP; x += STEP / 2) { const y = laneAt(lane, x); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  return [lo, hi];
}

/** Every obstacle must leave the lane ± (gap/2 − margin) clear at every x it covers. Moving ones are checked over
 *  their whole sweep (kites) or around where you'll meet them (gulls). */
export function laneIsClear(s: Pick<RaceState, 'lane' | 'obstacles' | 'nominal'>, gap: number): boolean {
  const clear = gap / 2 - 24;
  for (const o of s.obstacles) {
    let x0 = o.x, x1 = o.x + o.w;
    if (o.kind === 'gull') { const xm = (o.x0! * s.nominal) / (s.nominal + o.vx!); x0 = xm - 70; x1 = xm + 70; }
    const amp = o.amp ?? 0;
    for (let x = x0; x <= x1; x += 6) {
      const ly = laneAt(s.lane, x);
      if (o.y - amp < ly + clear && o.y + o.h + amp > ly - clear) return false;
    }
  }
  return true;
}

function generate(r: Rng, st: RaceState, tab: ReturnType<typeof raceTable>, density: number) {
  const gap = tab.gap, s = st.nominal;
  const grace = s * 5;
  const rhythm: SectionKind[] = ['open', 'stacks', 'open', 'canyon', 'reward', 'open', 'tunnel', 'wires', 'reward', 'stacks', 'open', 'canyon', 'wires', 'reward', 'tunnel', 'stacks'];
  let x = grace, i = 0;
  // one free feather in the grace period
  st.pickups.push({ kind: 'feather', x: s * 2.5, y: laneAt(st.lane, s * 2.5) });
  while (x < st.length - s * 1.5) {
    const kind = rhythm[i % rhythm.length]; i++;
    const len = s * between(r, 6, 9);
    const end = Math.min(x + len, st.length - s * 1.2);
    st.sections.push({ kind, x });
    for (let tries = 0; tries < 6; tries++) {
      const before = st.obstacles.length, beforeP = st.pickups.length;
      section(r, st, kind, x, end, gap, density, tab.moving);
      const added = { lane: st.lane, nominal: st.nominal, obstacles: st.obstacles.slice(before) };
      if (laneIsClear(added, gap)) break;
      st.obstacles.length = before; st.pickups.length = beforeP; // reroll
      if (tries === 5) section(r, st, 'open', x, end, gap, 0, 0);
    }
    x = end;
  }
  st.feathersTotal = st.pickups.filter((p) => p.kind === 'feather').length;
  st.ringsTotal = st.pickups.filter((p) => p.kind === 'ring').length;
  st.gatesTotal = st.pickups.filter((p) => p.kind === 'gate').length;
}

function pillarPair(st: RaceState, x: number, w: number, gap: number, top = true, bottom = true, kindTop: ObKind = 'cliff', kindBottom: ObKind = 'stack') {
  const [lo, hi] = laneSpan(st.lane, x, x + w);
  const a = lo - gap / 2, b = hi + gap / 2;
  if (top && a > TOP + 18) st.obstacles.push({ kind: kindTop, x, y: TOP - 40, w, h: a - (TOP - 40) });
  if (bottom && b < BOTTOM - 18) st.obstacles.push({ kind: kindBottom, x, y: b, w, h: BOTTOM + 40 - b });
}

function section(r: Rng, st: RaceState, kind: SectionKind, x0: number, x1: number, gap: number, density: number, moving: number) {
  const feather = (x: number, dy = 0) => st.pickups.push({ kind: 'feather', x, y: clamp(laneAt(st.lane, x) + dy, TOP + 20, BOTTOM - 20) });
  const span = x1 - x0;
  const every = (base: number) => base / Math.max(0.5, density);
  if (kind === 'open') {
    for (let x = x0 + 60; x < x1 - 60; x += every(260)) {
      const ly = laneAt(st.lane, x), side = r() < 0.5 ? -1 : 1;
      const yOff = ly + side * (gap / 2 + between(r, 10, 60));
      if (r() < moving) {
        const amp = between(r, 12, 26);
        const y = side < 0 ? ly - gap / 2 - 22 - amp - between(r, 0, 30) : ly + gap / 2 + amp + between(r, 0, 30);
        if (y > TOP && y < BOTTOM - 22) st.obstacles.push({ kind: 'kite', x, y, w: 22, h: 22, amp, phase: r() * 6.28 });
      } else if (yOff > TOP + 10 && yOff < BOTTOM - 30) st.obstacles.push({ kind: 'buoy', x, y: side < 0 ? yOff - 26 : yOff, w: 26, h: 26 });
      if (r() < 0.6) feather(x + 70, between(r, -20, 20));
    }
    if (r() < moving + 0.2) {
      const xm = x0 + span * 0.6, vx = 70;
      const ly = laneAt(st.lane, xm), side = r() < 0.5 ? -1 : 1;
      const gy = side < 0 ? ly - gap / 2 - 30 : ly + gap / 2 + 14;
      const xs = (xm * (st.nominal + vx)) / st.nominal; // spawn so you meet it near xm
      if (gy > TOP && gy < BOTTOM - 16) st.obstacles.push({ kind: 'gull', x: xs, x0: xs, y: gy, w: 26, h: 14, vx });
    }
  } else if (kind === 'stacks') {
    let top = r() < 0.5;
    for (let x = x0 + 80; x < x1 - 60; x += every(between(r, 170, 230))) {
      pillarPair(st, x, 34, gap, top, !top || r() < 0.35 * density);
      top = !top;
      feather(x + 17);
    }
  } else if (kind === 'tunnel') {
    for (let x = x0 + 80; x < x1 - 80; x += every(120)) {
      pillarPair(st, x, 46, gap + 20, true, true, 'cliff', 'chimney');
      if (r() < 0.5) feather(x + 80);
    }
  } else if (kind === 'canyon') {
    for (let x = x0 + 80; x < x1 - 60; x += every(190)) {
      pillarPair(st, x, between(r, 40, 70), gap, true, r() < 0.4 * density);
      feather(x + 100, between(r, -30, 30));
    }
  } else if (kind === 'wires') {
    for (let x = x0 + 80; x < x1 - 120; x += every(230)) {
      const ly = laneAt(st.lane, x + 60), side = r() < 0.5 ? -1 : 1;
      const y = side < 0 ? ly - gap / 2 - 4 : ly + gap / 2;
      if (y > TOP + 8 && y < BOTTOM - 8) st.obstacles.push({ kind: 'wire', x, y, w: 130, h: 4 });
      if (r() < 0.55) {
        const y2 = side < 0 ? ly + gap / 2 + 10 : ly - gap / 2 - 14;
        if (y2 > TOP + 8 && y2 < BOTTOM - 8) st.obstacles.push({ kind: 'wire', x: x + 20, y: y2, w: 110, h: 4 });
      }
      feather(x + 65);
    }
  } else if (kind === 'reward') {
    const rings = 1 + (r() < 0.5 ? 1 : 0);
    for (let k = 0; k < rings; k++) { const x = x0 + span * (0.25 + 0.4 * k); st.pickups.push({ kind: 'ring', x, y: laneAt(st.lane, x) + between(r, -50, 50) }); }
    const gx = x0 + span * 0.85; st.pickups.push({ kind: 'gate', x: gx, y: laneAt(st.lane, gx) });
    for (let x = x0 + 60; x < x1 - 40; x += 170) feather(x, Math.sin(x / 60) * 40);
  }
}

// ─── the sim ───
export function createRace(setup: SimSetup, cfg: RaceConfig): Sim<RaceState> {
  const r = makeRng(setup.seed);
  const tab = raceTable(setup.difficulty, setup.level);
  const nominal = setup.tuning.speed * tab.speed;
  const seconds = setup.seconds ?? tab.seconds;
  const length = nominal * seconds;
  const maxCharges = tab.charges + (setup.affinity ? 1 : 0);
  const hitScale = (setup.assist ? 0.8 : 1) * (setup.affinity ? 0.9 : 1);
  const st: RaceState = {
    t: 0, x: 0, y: 240, vy: 0, held: false, speed: nominal, nominal, length,
    lane: buildLane(r, length, tab.slope), obstacles: [], pickups: [], sections: [],
    charges: 1, maxCharges, meter: 0, boostT: 0, burstT: 0, tumbleT: 0, safeT: 0, tokens: setup.tokens, bounceCd: 0,
    feathers: 0, feathersTotal: 0, rings: 0, gatesC: 0, gatesE: 0, gatesTotal: 0, ringsTotal: 0, near: 0, bumps: 0, bounces: 0, saved: 0,
    racers: [], place: null, finishT: null, outro: 0, topSpeed: nominal,
    fx: [], line: null, lineT: 0, tauntsSaid: 0, ghost: [], ghostT: 0,
    hitW: 18 * hitScale, hitH: 14 * hitScale, tilt: 0, gap: tab.gap,
    courier: cfg.mode === 'courier', letter: 0, delivered: 0, wrong: 0, deliveredT: null, stamps: 0,
  };
  st.y = laneAt(st.lane, 0);
  generate(r, st, tab, setup.tuning.density * tab.density);
  const T0 = seconds;
  st.racers = st.courier ? [] : cfg.hosts.slice(0, 3).map((h, i) => ({ ...h, x: -30 - i * 24, off: [-26, 22, -6][i], target: T0 + (tab.rivals[i] * seconds) / tab.seconds, finished: null }));
  if (st.courier) {
    // mailbox pairs every ~9 s, one above and one below the lane; colours are painted as each pair comes into view
    const off = Math.min(58, tab.gap / 2 - 14);
    for (let x = nominal * 6, k = 0; x < length - nominal * 2; x += nominal * between(r, 7.5, 10), k++) {
      const ly = laneAt(st.lane, x);
      st.pickups.push({ kind: 'mail', x, y: ly - off, pair: k }, { kind: 'mail', x, y: ly + off, pair: k });
    }
  }
  const taunts = [...cfg.taunts];

  const say = (line: string) => { st.line = line; st.lineT = 2.2; };
  const hitTest = (o: Obstacle, bx: number, by: number, pad: number) => {
    const oy = o.kind === 'kite' ? o.y + Math.sin(st.t * 2.2 + (o.phase ?? 0)) * (o.amp ?? 0) : o.y;
    return bx + st.hitW / 2 + pad > o.x && bx - st.hitW / 2 - pad < o.x + o.w && by + st.hitH / 2 + pad > oy && by - st.hitH / 2 - pad < oy + o.h;
  };

  function update(dt: number, input: InputFrame) {
    if (st.finishT != null) { // outro: glide on, rivals finish
      st.outro += dt; st.x += st.nominal * 0.6 * dt; st.vy *= 0.9; st.y += st.vy * dt;
      moveRivals(dt); return;
    }
    st.t += dt;
    // input
    st.held = input.down;
    if (input.justDown) st.fx.push({ k: 'flap', x: st.x, y: st.y });
    if (input.boost && st.charges > 0 && st.boostT <= 0) {
      st.charges--; st.boostT = cfg.boostSeconds; st.fx.push({ k: 'boost', x: st.x, y: st.y });
    }
    // vertical physics: holding decelerates a dive before it climbs, so nothing snaps
    st.vy += (st.held ? cfg.flap : cfg.gravity) * dt;
    st.vy = clamp(st.vy, cfg.maxClimb, cfg.maxSink);
    st.y += st.vy * dt;
    st.tilt = clamp(st.vy / 520, -1, 1) * 18;
    st.bounceCd = Math.max(0, st.bounceCd - dt);
    if (st.y < TOP + st.hitH / 2) { st.y = TOP + st.hitH / 2; st.vy = 140; if (st.bounceCd <= 0) { st.bounces++; st.bounceCd = 0.6; st.fx.push({ k: 'bounce', x: st.x, y: st.y }); } }
    if (st.y > BOTTOM - st.hitH / 2) { st.y = BOTTOM - st.hitH / 2; st.vy = -180; if (st.bounceCd <= 0) { st.bounces++; st.bounceCd = 0.6; st.fx.push({ k: 'bounce', x: st.x, y: st.y }); } }
    // forward speed
    st.boostT = Math.max(0, st.boostT - dt); st.burstT = Math.max(0, st.burstT - dt);
    st.tumbleT = Math.max(0, st.tumbleT - dt); st.safeT = Math.max(0, st.safeT - dt);
    const mult = (st.tumbleT > 0 ? 0.2 : 1) * (st.boostT > 0 ? cfg.boostMult : st.burstT > 0 ? 1.25 : 1);
    st.speed = st.nominal * mult;
    st.topSpeed = Math.max(st.topSpeed, st.speed);
    st.x += st.speed * dt;
    // the meter fills slowly on its own, faster with near-misses and feathers
    st.meter += dt * 0.03;
    // obstacles
    const invuln = st.boostT > 0 || st.safeT > 0;
    for (const o of st.obstacles) {
      if (o.kind === 'gull') o.x = o.x0! - o.vx! * st.t;
      if (o.hit || o.x > st.x + 40 || o.x + o.w < st.x - 40) continue;
      if (hitTest(o, st.x, st.y, 0)) {
        o.hit = true;
        if (invuln) continue;
        if (st.tokens > 0) { st.tokens--; st.saved++; st.safeT = 0.8; st.fx.push({ k: 'token', x: st.x, y: st.y }); continue; }
        st.bumps++; st.tumbleT = 0.5; st.safeT = 1.1; st.vy *= 0.3; st.fx.push({ k: 'bump', x: st.x, y: st.y });
      } else if (!o.near && hitTest(o, st.x, st.y, 7) && o.x + o.w < st.x + 4) {
        o.near = true; st.near++; st.meter += 0.12; st.fx.push({ k: 'near', x: st.x, y: st.y });
      }
    }
    // courier: paint mailbox pairs as they come into view (one is always the letter you carry)
    if (st.courier) for (const p of st.pickups) {
      if (p.kind !== 'mail' || p.color != null || p.x - st.x > 420) continue;
      const mate = st.pickups.find((q) => q !== p && q.kind === 'mail' && q.pair === p.pair)!;
      const mine = Math.min(2, st.letter), right = r() < 0.5;
      const other = (mine + 1 + Math.floor(r() * 2)) % 3;
      p.color = right ? mine : other; mate.color = right ? other : mine;
    }
    // pickups
    for (const p of st.pickups) {
      if (p.taken || Math.abs(p.x - st.x) > 24) continue;
      const dy = Math.abs(p.y - st.y);
      if (p.kind === 'feather' && dy < 16 && Math.abs(p.x - st.x) < 14) { p.taken = true; st.feathers++; st.meter += 0.04; st.fx.push({ k: 'feather', x: p.x, y: p.y }); }
      else if (p.kind === 'mail' && Math.abs(p.x - st.x) < 6 && dy <= 34 && st.letter < 3) {
        p.taken = true;
        if (p.color === st.letter) { st.delivered++; st.letter++; st.deliveredT = st.t; st.fx.push({ k: 'gate', x: p.x, y: p.y }); }
        else { st.wrong++; st.fx.push({ k: 'bump', x: p.x, y: p.y }); }
      }
      else if (p.kind === 'ring' && dy < 24 && Math.abs(p.x - st.x) < 10) {
        p.taken = true; st.rings++; st.fx.push({ k: 'ring', x: p.x, y: p.y });
        if (st.charges < st.maxCharges) st.charges++; else st.meter += 0.5;
      } else if (p.kind === 'gate' && Math.abs(p.x - st.x) < 6) {
        p.taken = true;
        if (dy <= 16) { st.gatesC++; st.burstT = 0.8; st.fx.push({ k: 'gate', x: p.x, y: p.y }); }
        else if (dy <= 48) { st.gatesE++; p.edge = true; st.fx.push({ k: 'gate-edge', x: p.x, y: p.y }); }
      }
    }
    while (st.meter >= 1) {
      if (st.charges < st.maxCharges) { st.charges++; st.meter -= 1; st.fx.push({ k: 'charge', x: st.x, y: st.y }); } else { st.meter = 1; break; }
    }
    moveRivals(dt);
    // taunts at 25/50/75%
    const prog = st.x / st.length;
    if (st.tauntsSaid < 3 && prog >= 0.25 * (st.tauntsSaid + 1)) { st.tauntsSaid++; if (taunts.length) say(taunts.shift()!); }
    st.lineT = Math.max(0, st.lineT - dt); if (st.lineT <= 0) st.line = null;
    // ghost at 8 Hz
    st.ghostT += dt; if (st.ghostT >= 0.125) { st.ghostT -= 0.125; st.ghost.push(st.y); }
    // finish
    if (st.x >= st.length) {
      st.finishT = st.t;
      st.place = st.courier ? null : 1 + st.racers.filter((q) => q.finished != null).length;
      st.fx.push({ k: 'finish', x: st.x, y: st.y });
    }
  }

  function moveRivals(dt: number) {
    for (const q of st.racers) {
      if (q.finished != null) { q.x += st.nominal * 0.6 * dt; continue; }
      let v = st.length / q.target;
      // invisible rubber band: a little faster when you're far ahead, a little slower when far behind
      const lead = (st.x - q.x) / st.nominal; // seconds
      if (lead > 1.5) v *= 1.06; else if (lead < -1.5) v *= 0.96;
      q.x += v * dt;
      // never more than 3 s ahead of you
      q.x = Math.min(q.x, st.x + st.nominal * 3);
      if (q.x >= st.length) { q.finished = st.t; q.x = st.length; }
    }
  }

  const placePts = [0, 400, 250, 120, 50];
  function rawScore() {
    if (st.courier) return Math.max(0, [0, 250, 750, 1500][st.delivered] + (st.delivered === 3 ? Math.max(0, Math.round((seconds - (st.deliveredT ?? seconds)) * 12)) : 0) + st.feathers * 25 + st.rings * 30 + st.gatesC * 40 + st.near * 10 - st.wrong * 40 - st.bumps * 60 - st.bounces * 10);
    const dist = Math.floor(Math.min(st.x, st.length) / 10);
    return Math.max(0, dist + st.feathers * 25 + st.rings * 40 + st.gatesC * 60 + st.gatesE * 20 + st.near * 10
      + (st.place ? placePts[st.place] : 0) - st.bumps * 40 - st.bounces * 10);
  }
  // calibrated: an expert lands around 900 of 1000 (see scripts/arcade-balance.ts)
  const ceil = setup.difficulty === 'rookie' ? 1.07 : 1;
  const maxRaw = () => Math.round(ceil * (st.length / 10 + 400 + st.feathersTotal * 25 * 0.68 + st.ringsTotal * 40 + st.gatesTotal * 60 + 60));

  return {
    state: st,
    update,
    done: () => st.finishT != null && st.outro >= 1.2,
    hud(): HudModel {
      const ahead = st.racers.filter((q) => q.x > st.x).length;
      return {
        score: st.courier ? rawScore() : Math.round((1000 * rawScore()) / maxRaw()), progress: clamp(st.x / st.length, 0, 1), combo: 0, tokens: st.tokens,
        objective: st.courier ? (st.letter < 3 ? `Letter ${st.letter + 1}/3 → ${LETTER_NAMES[st.letter]} mailbox` : 'All letters delivered!') : undefined,
        line: st.line ?? undefined, place: st.courier ? undefined : st.place ?? 1 + ahead,
        boost: { charges: st.charges, max: st.maxCharges, meter: st.meter, active: st.boostT > 0 },
        racers: st.courier ? undefined : [{ name: 'You', progress: clamp(st.x / st.length, 0, 1), me: true }, ...st.racers.map((q) => ({ name: q.name, face: q.face, progress: clamp(q.x / st.length, 0, 1) }))],
      };
    },
    result(): RawRun {
      const place = st.place ?? 4;
      const g = new Int8Array(st.ghost.map((y) => clamp(Math.round(y / 4) - 60, -127, 127)));
      let bin = ''; for (const b of new Uint8Array(g.buffer)) bin += String.fromCharCode(b);
      const ghost = typeof btoa === 'function' ? btoa(bin).slice(0, 2048) : undefined;
      if (st.courier) return {
        raw: rawScore(), max: rawScore() || 1, perfects: st.delivered, misses: st.wrong + st.bumps, maxCombo: st.near,
        rainbow: st.delivered === 3 && (st.deliveredT ?? 99) < 60 && st.feathers >= 10 && st.bumps === 0,
        lines: [
          { label: 'Letters delivered', value: `${st.delivered}/3` }, { label: 'Stamps', value: String(st.feathers) },
          { label: 'Wrong mailboxes', value: String(st.wrong) }, { label: 'Bumps', value: String(st.bumps) },
          { label: 'Last letter at', value: st.deliveredT != null ? `${Math.round(st.deliveredT)} s` : '–' },
        ],
      };
      return {
        raw: rawScore(), max: maxRaw(), perfects: st.gatesC + st.rings, misses: st.bumps, maxCombo: st.near, place, ghost,
        rainbow: place === 1 && st.feathers >= 12 && st.bumps === 0 && st.saved === 0,
        lines: [
          { label: 'Finish', value: ['1st', '2nd', '3rd', '4th'][place - 1] ?? '4th' },
          { label: 'Golden feathers', value: `${st.feathers}/${st.feathersTotal}` },
          { label: 'Near-misses', value: String(st.near) },
          { label: 'Bumps', value: String(st.bumps) },
          { label: 'Rings & wind gates', value: `${st.rings + st.gatesC + st.gatesE}` },
          { label: 'Top speed', value: `${Math.round(st.topSpeed)} px/s` },
        ],
      };
    },
  };
}

export function decodeGhost(s: string | undefined): number[] | null {
  if (!s || typeof atob !== 'function') return null;
  try { const b = atob(s); const out: number[] = []; for (let i = 0; i < b.length; i++) out.push(((b.charCodeAt(i) << 24) >> 24) * 4 + 240); return out; }
  catch { return null; }
}
export { pick };
