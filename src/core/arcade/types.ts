// The Flight Circuit (v1.56): shared types for the 20-event league. Pure data, no DOM, no React.
export type CupId = 'hedgerow' | 'gale' | 'waterside' | 'chorus' | 'moon' | 'crown';
export type Difficulty = 'rookie' | 'pro' | 'champion';
export type StatKind = 'song' | 'display' | 'sky' | 'forage';
export type EngineKind = 'runner' | 'orbit' | 'rhythm' | 'drag' | 'grid' | 'duel' | 'relay';

export type GameId =
  | 'flycatcher' | 'beak-berry' | 'berry-volley' | 'drumline'
  | 'windward-dash' | 'thermal-ladder' | 'stoop' | 'pigeon-post'
  | 'kingfisher-dive' | 'glacier-glide' | 'stork-stack' | 'feather-pop'
  | 'skyring' | 'dawn-chorus' | 'courtship-stage' | 'murmuration'
  | 'night-watch' | 'plumage-pairs' | 'hawk-eye' | 'echo-chase'
  | 'hover-sip' | 'sky-joust' | 'aviary-relay' | 'champions-gauntlet';

export interface Tuning {
  speed: number;    // engine-specific base speed (px/s for runners, multiplier for others)
  density: number;  // hazard / gate density multiplier
  window: number;   // timing-window multiplier (1.35 / 1.0 / 0.8)
  target: number;   // normalized score the host aims for
}

export interface GameMeta {
  id: GameId;
  cup: CupId;
  order: number;                     // 1..4 within the cup
  name: string;
  tagline: string;
  blurb: string;
  howTo: [string, string, string];   // do / avoid / big score
  tutorial: string;
  fact: string;
  stat: StatKind;
  engine: EngineKind;
  scene: string;                     // SCENES key
  scenes?: Partial<Record<Difficulty, string>>;
  duration: number;                  // seconds (Pro)
  complexity: 'S' | 'M' | 'L';
  affinity: { families: string[]; perk: string };
  rainbow: string;
  hostLine: string;
  playable: boolean;                 // false = announced, arrives in a later update
  tuning: Record<Difficulty, Tuning>;
}

export interface ArcadeBird {
  id: string;            // sighting id, 'partner' or 'loaner'
  speciesId: string;
  name: string;
  level: number;
  quality: number;
  parts?: number[];
  family: string;
  stats: Record<StatKind, number>;
  bond: number;          // 0..0.3
}

export interface InputFrame {
  down: boolean;
  justDown: boolean;
  justUp: boolean;
  x: number;             // 0..1 across the play area
  y: number;
  tap: boolean;          // released within 200 ms and 12 px
  side: 'left' | 'right' | null; // which half the latest press landed on
  boost: boolean;        // the BOOST button (or Shift)
  swipe?: 'up' | 'down' | 'left' | 'right' | null; // a flick (> 30 px within 250 ms), reported once on release
  held?: number;         // seconds the current press has lasted
  travel?: number;       // how far the current press has moved, as a share of the play-area width
}

export const NO_INPUT: InputFrame = { down: false, justDown: false, justUp: false, x: 0.5, y: 0.5, tap: false, side: null, boost: false, swipe: null, held: 0, travel: 0 };

/** Generic juice events every game can report; the drawing kit turns them into sound, particles and labels. */
export interface GFx { k: 'perfect' | 'good' | 'miss' | 'pick' | 'bump' | 'token' | 'moment' | 'stray' | 'big' | 'tick' | 'flap' | 'boost'; x: number; y: number; combo?: number; text?: string }

export interface HudModel {
  score: number;
  progress: number;      // 0..1
  combo: number;
  tokens: number;
  line?: string;         // short host / prompt line
  place?: number;        // race position, 1-based
  boost?: { charges: number; max: number; meter: number; active: boolean; label?: string };
  objective?: string;    // one short line under the score ("Letter 2/3 → red mailbox")
  timeLeft?: number;     // v1.65: seconds left on a clocked event (drives the final countdown)
  racers?: { name: string; face?: string; progress: number; me?: boolean }[];
}

/** What an engine reports when a run ends. */
export interface RawRun {
  raw: number;
  max: number;
  perfects: number;
  misses: number;
  maxCombo: number;
  rainbow: boolean;
  place?: number;
  ghost?: string;
  lines: { label: string; value: string }[]; // score breakdown (first five shown)
}

export interface RunResult extends RawRun {
  gameId: GameId;
  birdId: string;
  difficulty: Difficulty;
  score: number;         // normalized 0..1200, difficulty applied
  stars: 0 | 1 | 2 | 3;
  durationMs: number;
  seed: number;
  assisted: boolean;
  at: string;
}

/** Everything a headless simulation needs. No canvas, no clock, no Math.random. */
export interface SimSetup {
  difficulty: Difficulty;
  tuning: Tuning;
  seed: number;
  tokens: number;        // Second Wind
  affinity: boolean;
  assist: boolean;
  windowBonus: number;   // extra timing window from the bird's stat, 0..0.2
  level?: number;        // trainer level: courses get faster and tighter as you level up (1–50)
  seconds?: number;      // a shorter run (relay legs and Gauntlet stages)
}

export interface Sim<S> {
  state: S;
  update(dt: number, input: InputFrame): void;
  hud(): HudModel;
  done(): boolean;
  result(): RawRun;
}
