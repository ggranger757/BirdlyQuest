// Call & response engine (Dawn Chorus, Courtship Stage): a phrase is shown on the beat, then you answer it, in order
// and in rhythm. Pads mode: four singing pips you tap. Swipe mode: four poses you swipe. A wrong answer ends the
// phrase. Phrases grow longer. Courtship ends with an 8-beat freestyle where any pose on the beat scores.
import type { InputFrame, SimSetup, Sim } from '../types';
import { NO_INPUT } from '../types';
import { base, hudOf, judge, lapses, pace, press, rawRun, say, tick, win, type Base, type BotFactory, type GameDef } from '../sim';
import { between, makeRng } from '../rng';

export type Mode = 'pads' | 'swipe';
export const PADS = [{ x: 100, y: 300 }, { x: 260, y: 300 }, { x: 100, y: 400 }, { x: 260, y: 400 }];
export const DIRS = ['up', 'right', 'down', 'left'] as const;
export interface Note { sym: number; at: number; got: 'perfect' | 'good' | 'miss' | null }
export interface CRState extends Base {
  mode: Mode; beat: number; phase: 'show' | 'answer' | 'rest' | 'free' | 'over'; phaseAt: number;
  phrase: Note[]; shownUpTo: number; len: number; phrases: number; perfectPhrases: number; lastSym: number | null; lastAt: number;
  freeBeats: number; freeHit: number; perfectW: number; goodW: number; lag: number;
}

export function createCR(setup: SimSetup, mode: Mode): Sim<CRState> {
  const r = makeRng(setup.seed);
  const b = base(setup, 60);
  const sp = pace(setup), w = win(setup);
  const st: CRState = {
    ...b, mode, beat: 0.6 / sp, phase: 'rest', phaseAt: 1.2, phrase: [], shownUpTo: -1, len: 3, phrases: 0, perfectPhrases: 0, lastSym: null, lastAt: -9,
    freeBeats: 0, freeHit: 0, perfectW: 0.085 * w, goodW: 0.18 * w, lag: mode === 'swipe' ? 0.1 : 0,
  };
  if (setup.affinity) st.tokens++;
  const freeAt = mode === 'swipe' ? st.seconds - 9 : Infinity;
  function newPhrase() {
    const n = st.len; const syms: number[] = [];
    for (let i = 0; i < n; i++) { let s = Math.floor(r() * 4); if (i > 0 && s === syms[i - 1] && r() < 0.6) s = (s + 1 + Math.floor(r() * 3)) % 4; syms.push(s); }
    st.phrase = syms.map((sym) => ({ sym, at: 0, got: null }));
    st.phase = 'show'; st.phaseAt = st.t + st.beat; st.shownUpTo = -1;
  }
  function endPhrase(clean: boolean) {
    st.phrases++;
    if (clean && st.phrase.every((n) => n.got === 'perfect')) { st.perfectPhrases++; st.raw += 60 + st.len * 10; st.fx.push({ k: 'moment', x: 180, y: 200, text: 'PERFECT PHRASE' }); }
    if (st.phrases % 2 === 0) st.len = Math.min(mode === 'pads' ? 7 : 6, st.len + 1);
    st.phase = 'rest'; st.phaseAt = st.t + st.beat * 1.5;
  }
  function inputSym(inp: InputFrame): number | null {
    if (mode === 'swipe') { if (!inp.swipe) return null; return DIRS.indexOf(inp.swipe); }
    if (!inp.justDown) return null;
    const x = inp.x * 360, y = inp.y * 480;
    let best = -1, bd = 70;
    PADS.forEach((p, i) => { const d = Math.max(Math.abs(p.x - x) / 1.5, Math.abs(p.y - y)); if (d < bd) { bd = d; best = i; } });
    return best >= 0 ? best : null;
  }
  const spot = (sym: number) => (mode === 'pads' ? PADS[sym] : { x: 180, y: 330 });

  function update(dt: number, inp: InputFrame) {
    if (!tick(st, dt, st.phase === 'over')) return;
    const sym = inputSym(inp);
    if (sym != null) { st.lastSym = sym; st.lastAt = st.t; }
    const now = st.t - st.lag; // swipes land a moment after the beat they were aimed at
    if (st.phase === 'rest' && st.t >= st.phaseAt) {
      if (st.t >= freeAt) { st.phase = 'free'; st.phaseAt = st.t + st.beat; st.freeBeats = 0; say(st, 'FREESTYLE! Any pose, on the beat.'); }
      else if (st.t >= st.seconds - 1) st.phase = 'over';
      else newPhrase();
    } else if (st.phase === 'show') {
      const i = Math.floor((st.t - st.phaseAt) / st.beat);
      if (i > st.shownUpTo && i < st.phrase.length) { st.shownUpTo = i; st.fx.push({ k: 'tick', x: spot(st.phrase[i].sym).x, y: spot(st.phrase[i].sym).y }); }
      if (i >= st.phrase.length) {
        st.phase = 'answer';
        const t0 = st.phaseAt + (st.phrase.length + 1) * st.beat; // one count-in beat after the last shown note
        st.phrase.forEach((n, k) => { n.at = t0 + k * st.beat; });
        say(st, 'Your turn!', st.beat * 1.2);
      }
      if (sym != null) st.fx.push({ k: 'stray', x: 180, y: 300 });
    } else if (st.phase === 'answer') {
      const next = st.phrase.find((n) => !n.got)!;
      if (sym != null) {
        const e = Math.abs(now - next.at);
        const p = spot(sym);
        if (sym !== next.sym) { next.got = judge(st, 'miss', { perfect: 0, good: 0 }, p.x, p.y, mode === 'pads' ? 'WRONG PIP' : 'WRONG POSE'); if (next.got === 'miss') { endPhrase(false); return; } }
        else if (e <= st.perfectW) next.got = judge(st, 'perfect', { perfect: 60, good: 30 }, p.x, p.y);
        else if (e <= st.goodW) next.got = judge(st, 'good', { perfect: 60, good: 30 }, p.x, p.y);
        else if (e <= st.beat * 0.5) { next.got = 'good'; st.goods++; st.raw += 10; st.combo = 0; st.fx.push({ k: 'good', x: p.x, y: p.y, text: now < next.at ? 'EARLY' : 'LATE' }); }
        else { next.got = judge(st, 'miss', { perfect: 0, good: 0 }, p.x, p.y, 'OFF BEAT'); if (next.got === 'miss') { endPhrase(false); return; } }
      } else if (now - next.at > st.beat * 0.5) {
        const p = spot(next.sym);
        next.got = judge(st, 'miss', { perfect: 0, good: 0 }, p.x, p.y, 'MISSED');
        if (next.got === 'miss') { endPhrase(false); return; }
      }
      if (st.phrase.every((n) => n.got)) endPhrase(true);
    } else if (st.phase === 'free') {
      const k = Math.round((now - st.phaseAt) / st.beat), at = st.phaseAt + k * st.beat;
      if (sym != null && k >= 0 && k < 8) {
        const e = Math.abs(now - at);
        if (e <= st.goodW) { st.freeHit++; judge(st, e <= st.perfectW ? 'perfect' : 'good', { perfect: 50, good: 25 }, 180, 330, 'STRUT!'); }
      }
      st.freeBeats = Math.max(st.freeBeats, k);
      if (now - st.phaseAt > 8.3 * st.beat) { if (st.freeHit >= 8) { st.raw += 150; st.fx.push({ k: 'moment', x: 180, y: 220, text: 'THE CROWD BOWS' }); } st.phase = 'over'; }
    }
  }
  return {
    state: st, update, done: () => st.done,
    hud: () => hudOf(st, { objective: st.phase === 'show' ? 'Watch…' : st.phase === 'answer' ? 'Your turn!' : st.phase === 'free' ? 'Freestyle on the beat!' : `Phrase ${st.phrases + 1} · ${st.len} notes` }),
    result: () => rawRun(st, mode === 'pads' ? st.perfectPhrases >= 8 : st.misses === 0 && st.freeHit >= 8 && st.perfects > 10, [
      { label: 'Perfect phrases', value: `${st.perfectPhrases} of ${st.phrases}` }, { label: 'Perfect / good / miss', value: `${st.perfects} / ${st.goods} / ${st.misses}` },
      { label: 'Longest combo', value: String(st.maxCombo) }, ...(mode === 'swipe' ? [{ label: 'Freestyle beats', value: `${st.freeHit}/8` }] : []),
    ]),
  };
}

export const crBot = (mode: Mode): BotFactory<CRState> => (p, r) => {
  const away = lapses(p, r); const plan = new Map<number, number>();
  return (st, dt) => {
    const off = away(dt);
    const now = st.t - st.lag;
    const send = (sym: number) => (mode === 'pads' ? press(PADS[sym].x / 360, PADS[sym].y / 480) : { ...NO_INPUT, swipe: DIRS[sym], justUp: true });
    if (st.phase === 'answer') {
      const next = st.phrase.find((n) => !n.got);
      if (!next) return NO_INPUT;
      if (!plan.has(next.at)) plan.set(next.at, next.at + between(r, -1, 1) * p.err * 1.5);
      const when = plan.get(next.at)!;
      if (now < when && now + dt >= when && !off) {
        const wrong = r() < p.err * 0.8 + (st.len - 3) * p.err * 0.15; // longer phrases are harder to remember
        return send(wrong ? (next.sym + 1) % 4 : next.sym);
      }
    } else if (st.phase === 'free') {
      const k = Math.round((now - st.phaseAt) / st.beat);
      const at = st.phaseAt + Math.max(0, k) * st.beat + between(r, -1, 1) * p.err * 0.08;
      if (now < at && now + dt >= at && !off && k < 8) return send(Math.floor(r() * 4));
    }
    return NO_INPUT;
  };
};

export const dawnDef: GameDef<CRState> = { create: (s) => createCR(s, 'pads'), bot: crBot('pads'), factor: 0.69 };
export const courtDef: GameDef<CRState> = { create: (s) => createCR(s, 'swipe'), bot: crBot('swipe'), factor: (s) => (s.difficulty === 'champion' ? 0.74 : 0.83) };
