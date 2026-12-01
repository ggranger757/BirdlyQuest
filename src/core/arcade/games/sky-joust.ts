// Sky Joust: a friendly aerial game of tag. Drag to fly, tap to dash at your finger, hold still to guard. A dash that
// touches the other bird's tail is a tag; a dash into a guard bounces off. Most tags in a round wins it; first to two
// rounds wins the match. Nobody is hurt: a tagged bird tumbles, shakes its feathers and carries on.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, diffIndex, hudOf, lapses, pace, rawRun, say, tick, type Base, type GameDef, type Profile } from '../sim';
import { between, clamp, makeRng, type Rng } from '../rng';
import { levelRamp } from '../scoring';

export const ARENA = { x0: 20, y0: 50, x1: 340, y1: 450 };
export interface Flier { x: number; y: number; vx: number; vy: number; face: number; dashT: number; cool: number; guardT: number; guardCool: number; stun: number; safe: number; tags: number; tx: number; ty: number }
export interface JoustState extends Base {
  me: Flier; foe: Flier; round: number; roundT: number; roundLen: number; wins: number; losses: number; tagged: number; totalTags: number;
  phase: 'play' | 'between' | 'over' | 'regroup'; betweenT: number; ai: { think: number; mode: 'chase' | 'circle' | 'retreat'; modeT: number; wantDash: number };
}
const DASH = 0.22, COOL = 1.1, R = 18;
const fresh = (x: number, y: number, face: number): Flier => ({ x, y, vx: 0, vy: 0, face, dashT: 0, cool: 0, guardT: 0, guardCool: 0, stun: 0, safe: 0, tags: 0, tx: x, ty: y });

/** One flier's movement for a frame. `want` = where it is flying; dash/guard are requests. */
function fly(f: Flier, dt: number, want: { x: number; y: number } | null, dash: { x: number; y: number } | null, guard: boolean, speed: number, dashMul = 1) {
  f.cool = Math.max(0, f.cool - dt); f.stun = Math.max(0, f.stun - dt); f.safe = Math.max(0, f.safe - dt); f.guardCool = Math.max(0, f.guardCool - dt);
  if (f.dashT > 0) { f.dashT -= dt; }
  else if (f.stun > 0) { f.vx *= 0.9; f.vy *= 0.9; }
  else if (guard && f.guardCool <= 0) { f.guardT += dt; f.vx *= 0.8; f.vy *= 0.8; if (f.guardT > 1.2) { f.guardT = 0; f.guardCool = 0.8; } }
  else {
    if (f.guardT > 0) { f.guardT = 0; f.guardCool = 0.4; }
    if (dash && f.cool <= 0) {
      const dx = dash.x - f.x, dy = dash.y - f.y, d = Math.hypot(dx, dy) || 1;
      f.vx = (dx / d) * 520 * dashMul; f.vy = (dy / d) * 520 * dashMul; f.dashT = DASH; f.cool = COOL;
    } else if (want) {
      const dx = want.x - f.x, dy = want.y - f.y, d = Math.hypot(dx, dy);
      const tvx = d > 4 ? (dx / d) * Math.min(speed, d * 4) : 0, tvy = d > 4 ? (dy / d) * Math.min(speed, d * 4) : 0;
      f.vx += (tvx - f.vx) * Math.min(1, dt * 6); f.vy += (tvy - f.vy) * Math.min(1, dt * 6);
    } else { f.vx *= 0.94; f.vy *= 0.94; }
  }
  f.x = clamp(f.x + f.vx * dt, ARENA.x0, ARENA.x1); f.y = clamp(f.y + f.vy * dt, ARENA.y0, ARENA.y1);
  if (Math.abs(f.vx) > 10) f.face = Math.sign(f.vx);
}

function create(setup: SimSetup): Sim<JoustState> {
  const r = makeRng(setup.seed);
  const di = diffIndex(setup), k = levelRamp(setup.level), sp = pace(setup);
  const b = base(setup, 90);
  const roundLen = (setup.seconds ?? 90) / 3;
  const st: JoustState = { ...b, me: fresh(100, 250, 1), foe: fresh(260, 250, -1), round: 1, roundT: 0, roundLen, wins: 0, losses: 0, tagged: 0, totalTags: 0, phase: 'play', betweenT: 0,
    ai: { think: 0, mode: 'circle', modeT: 0, wantDash: -1 } };
  // the rival's skill: reaction time, aim, and how often it guards — sharper at Champion and higher trainer levels
  const AI = { react: [0.34, 0.3, 0.26][di] * (1 - 0.14 * k), aim: [30, 24, 18][di] * (1 - 0.18 * k), guard: [0.48, 0.55, 0.62][di] + 0.08 * k, speed: [170, 180, 190][di] * (1 + 0.08 * k) };
  const dashBonus = setup.affinity ? 1.1 : 1;
  function contact(a: Flier, bb: Flier, mine: boolean) {
    if (a.dashT <= 0 || bb.safe > 0 || Math.hypot(a.x - bb.x, a.y - bb.y) > R * 2) return;
    if (bb.guardT > 0) {
      a.dashT = 0; a.stun = 0.6; a.vx = -a.vx * 0.5; a.vy = -a.vy * 0.5; bb.guardT = 0; bb.guardCool = 0.3;
      st.fx.push({ k: mine ? 'bump' : 'good', x: bb.x, y: bb.y - 20, text: mine ? 'BLOCKED' : 'GUARDED!' });
      if (!mine) st.raw += 30;
      return;
    }
    a.tags++; a.dashT = 0; bb.stun = 0.45; bb.safe = 1.1; bb.vx = a.vx * 0.6; bb.vy = a.vy * 0.6;
    st.phase = 'regroup'; st.betweenT = 0.9; // like a fencing bout: both birds return to their sides
    if (mine) { st.totalTags++; st.combo++; st.maxCombo = Math.max(st.maxCombo, st.combo); st.perfects++; st.raw += 60; st.fx.push({ k: 'perfect', x: bb.x, y: bb.y - 20, text: 'TAG!', combo: st.combo }); }
    else if (st.tokens > 0) { st.tokens--; st.saved++; a.tags--; st.fx.push({ k: 'token', x: bb.x, y: bb.y, text: 'DODGED!' }); }
    else { st.tagged++; st.combo = 0; st.misses++; st.raw = Math.max(0, st.raw - 25); st.fx.push({ k: 'miss', x: bb.x, y: bb.y - 20, text: 'TAGGED' }); }
  }
  function runAI(dt: number) {
    const ai = st.ai, f = st.foe, me = st.me;
    ai.think -= dt; ai.modeT -= dt;
    const d = Math.hypot(me.x - f.x, me.y - f.y);
    // guard when the player is dashing at us
    const incoming = me.dashT > 0 && (me.vx * (f.x - me.x) + me.vy * (f.y - me.y)) > 0 && d < 150;
    let guard = false, dash: { x: number; y: number } | null = null, want: { x: number; y: number } | null = null;
    if (ai.think <= 0) {
      ai.think = AI.react * between(r, 0.7, 1.3);
      if (incoming && r() < AI.guard) ai.wantDash = -2; // guard
      else if (ai.mode !== 'retreat' && d < 150 && f.cool <= 0 && r() < 0.75) ai.wantDash = 1;
      else ai.wantDash = -1;
      if (ai.modeT <= 0) { ai.mode = ai.mode === 'retreat' ? 'chase' : r() < 0.55 ? 'chase' : 'circle'; ai.modeT = between(r, 1.2, 2.4); }
    }
    if (ai.wantDash === -2) guard = incoming || f.guardT > 0 && f.guardT < 0.5;
    if (ai.wantDash === 1) { const lead = 0.12; dash = { x: me.x + me.vx * lead + between(r, -1, 1) * AI.aim, y: me.y + me.vy * lead + between(r, -1, 1) * AI.aim }; ai.wantDash = -1; }
    if (ai.mode === 'chase') want = { x: me.x - me.face * 50, y: me.y + 10 };
    else if (ai.mode === 'circle') { const a = st.t * 1.4; want = { x: me.x + Math.cos(a) * 110, y: me.y + Math.sin(a) * 90 }; }
    else want = { x: clamp(f.x + (f.x - me.x), ARENA.x0 + 30, ARENA.x1 - 30), y: clamp(f.y + (f.y - me.y), ARENA.y0 + 30, ARENA.y1 - 30) };
    fly(f, dt, want, dash, guard, AI.speed);
  }
  function endRound() {
    const mine = st.me.tags, theirs = st.foe.tags;
    if (mine > theirs) { st.wins++; st.raw += 160; st.fx.push({ k: 'moment', x: 180, y: 200, text: `ROUND ${st.round}: YOURS ${mine}–${theirs}` }); }
    else if (theirs > mine) { st.losses++; st.fx.push({ k: 'big', x: 180, y: 200, text: `ROUND ${st.round}: RIVAL ${theirs}–${mine}` }); }
    else st.fx.push({ k: 'big', x: 180, y: 200, text: `ROUND ${st.round}: DRAW ${mine}–${theirs}` });
    if (st.wins >= 2 || st.losses >= 2 || st.round >= 3) {
      st.phase = 'over';
      if (st.wins > st.losses) { st.raw += 220; say(st, 'Match won!', 2); } else say(st, st.wins === st.losses ? 'A drawn match.' : 'Your rival takes the match.', 2);
    } else { st.phase = 'between'; st.betweenT = 1.6; }
  }
  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt, st.phase === 'over')) return;
    if (st.phase === 'regroup') {
      st.betweenT -= dt; st.roundT += dt;
      const pull = (f: Flier, x: number) => { f.x += (x - f.x) * Math.min(1, dt * 5); f.y += (250 - f.y) * Math.min(1, dt * 5); f.vx = f.vy = 0; f.dashT = 0; f.guardT = 0; };
      pull(st.me, 100); pull(st.foe, 260);
      if (st.betweenT <= 0) { st.phase = 'play'; st.me.cool = 0.3; st.foe.cool = 0.5; }
      if (st.roundT >= st.roundLen) endRound();
      return;
    }
    if (st.phase === 'between') {
      st.betweenT -= dt;
      if (st.betweenT <= 0) { st.round++; st.roundT = 0; st.me = { ...fresh(100, 250, 1) }; st.foe = { ...fresh(260, 250, -1) }; st.phase = 'play'; say(st, `Round ${st.round}`, 1.2); }
      return;
    }
    st.roundT += dt;
    // your controls: hold still to guard, tap to dash at your finger, drag to fly
    const still = inp.down && (inp.held ?? 0) > 0.22 && (inp.travel ?? 0) < 0.03;
    const dash = inp.tap ? { x: inp.x * 360, y: inp.y * 480 } : null;
    const want = inp.down && !still ? { x: inp.x * 360, y: inp.y * 480 } : null;
    if (dash && st.me.cool <= 0 && st.me.stun <= 0) st.fx.push({ k: 'boost', x: st.me.x, y: st.me.y });
    fly(st.me, dt, want, dash, still, 175 * sp, dashBonus); // falcons and hummingbirds dash a touch farther
    runAI(dt);
    contact(st.me, st.foe, true); if (st.phase === 'play') contact(st.foe, st.me, false);
    if (st.roundT >= st.roundLen) endRound();
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => ({ ...hudOf(st, { objective: `R${st.round} · You ${st.me.tags}–${st.foe.tags} Rival · ${st.wins}–${st.losses}` }), progress: clamp(((st.round - 1) * st.roundLen + st.roundT) / (3 * st.roundLen), 0, 1) }),
    result: () => rawRun(st, st.wins === 2 && st.losses === 0 && st.totalTags >= 10 && st.tagged === 0, [
      { label: 'Match', value: st.wins > st.losses ? `Won ${st.wins}–${st.losses}` : st.wins < st.losses ? `Lost ${st.wins}–${st.losses}` : `Drawn ${st.wins}–${st.losses}` },
      { label: 'Tags', value: String(st.totalTags) }, { label: 'Times tagged', value: String(st.tagged) }, { label: 'Longest tag streak', value: String(st.maxCombo) },
    ], { place: st.wins > st.losses ? 1 : 2 }),
  };
}

/** The same rival brain, playing your side (for calibration). */
export function joustBot(p: Profile, r: Rng) {
  const away = lapses(p, r); let think = 0, plan: 'fly' | 'dash' | 'guard' = 'fly', aimX = 0, aimY = 0;
  return (st: JoustState, dt: number): InputFrame => {
    if (st.phase !== 'play' || away(dt)) return NO_INPUT;
    const me = st.me, f = st.foe, d = Math.hypot(me.x - f.x, me.y - f.y);
    think -= dt;
    if (think <= 0) {
      think = p.react + 0.12;
      const incoming = f.dashT > 0 && d < 150;
      if (incoming && r() > p.err * 4) plan = 'guard';
      else if (d < 140 && me.cool <= 0 && f.safe <= 0 && r() < 0.8) { plan = 'dash'; aimX = f.x + f.vx * 0.12 + between(r, -1, 1) * p.err * 300; aimY = f.y + f.vy * 0.12 + between(r, -1, 1) * p.err * 300; }
      else plan = 'fly';
    }
    if (plan === 'dash') { plan = 'fly'; return { ...NO_INPUT, tap: true, justUp: true, x: aimX / 360, y: aimY / 480 }; }
    if (plan === 'guard') return { ...NO_INPUT, down: true, held: 0.5, travel: 0, x: me.x / 360, y: me.y / 480 };
    return { ...NO_INPUT, down: true, held: 0.1, travel: 0.2, x: (f.x - f.face * 60) / 360, y: (f.y - 20) / 480 };
  };
}

export const def: GameDef<JoustState> = { create, bot: joustBot, fixedMax: (s) => ({ rookie: 1750, pro: 1600, champion: 1500 })[s.difficulty] };
