// The six cups, their hosts, and the Circuit Board rivals (the Waterside Cup joined in v1.66). Rival scores are deterministic, never random at runtime.
import type { CupId } from './types';
import { clamp, hash01 } from './rng';

export interface Host {
  id: string; name: string; title: string; face?: string; bird: string; // species id
  pre: string; mid: string; win: string; lose: string;
}
export interface Cup {
  id: CupId; name: string; level: number; trophy: string; fantasy: string; intro: string;
  accent: string; accent2: string; host: Host; rivals: CircuitRival[];
}
export interface CircuitRival { id: string; name: string; title: string; face: string; bird: string }

const t = (n: number) => `trainers/t${String(n).padStart(3, '0')}.png`;

export const CUPS: Cup[] = [
  { id: 'hedgerow', name: 'Hedgerow Cup', level: 1, trophy: 'Woven Nest Trophy', accent: '#8DB80F', accent2: '#E8A33D',
    fantasy: 'The front-garden games: catch, dash, volley and forage.',
    intro: 'Okay okay okay! The Hedgerow Cup is the best cup. I might be biased. I’m the host.',
    host: { id: 'pip', name: 'Pip', title: 'Backyard rookie', face: t(2), bird: 'houspa',
      pre: 'Okay okay okay! Show me the good stuff!', mid: 'Whoa, keep going!', win: 'THAT WAS SO COOL. Can you teach me that one?', lose: 'Aww, man! But you looked great doing it!' },
    rivals: [
      { id: 'rosa', name: 'Rosa Vega', title: 'Community gardener', face: t(12), bird: 'sonspa' },
      { id: 'mina', name: 'Mina', title: 'Paper-crane artist', face: t(19), bird: 'amegfi' },
      { id: 'amos', name: 'Brother Amos', title: 'Monastery beekeeper', face: t(6), bird: 'grswoo' },
    ] },
  { id: 'gale', name: 'Gale Cup', level: 7, trophy: 'Brass Windvane Cup', accent: '#4FA7E3', accent2: '#DDE6F0',
    fantasy: 'Rings, thermals, dives and delivery.',
    intro: 'Ahoy! Welcome to the Gale Cup. Fair winds or foul, the sky is the course. You’ll be the first to beat me on home water, or the latest to try.',
    host: { id: 'gale', name: 'Captain Gale', title: 'Shoreline racer', face: t(23), bird: 'ribgul',
      pre: 'Fair winds or foul, the sky is the course.', mid: 'Still in my wake!', win: 'You’d make a fine first mate. Don’t let it go to your head.', lose: 'Ha! Caught you in my wake. Rematch?' },
    rivals: [
      { id: 'kofi', name: 'Kofi', title: 'Bike courier', face: t(30), bird: 'rocpig' },
      { id: 'rio', name: 'Rio', title: 'Surf instructor', face: t(41), bird: 'silgul' },
      { id: 'nova', name: 'Nova', title: 'Drone engineer', face: t(27), bird: 'amekes' },
    ] },
  { id: 'waterside', name: 'Waterside Cup', level: 13, trophy: 'Silver Reed Trophy', accent: '#3FC1C9', accent2: '#BFF3F0',
    fantasy: 'The lakeshore games: dive, glide, stack and preen.',
    intro: 'Welcome to the water’s edge. Patience catches more fish than splashing. Mostly.',
    host: { id: 'marlo', name: 'Marlo', title: 'River ranger', face: t(8), bird: 'grbher',
      pre: 'Stand still. Watch the water. Then go.', mid: 'Steady, steady…', win: 'Clean as a heron’s strike. Well done.', lose: 'The river keeps its secrets today. Tomorrow, maybe.' },
    rivals: [
      { id: 'juno', name: 'Juno', title: 'Kayak guide', face: t(37), bird: 'comloo' },
      { id: 'tavi', name: 'Tavi', title: 'Ice fisher', face: t(28), bird: 'mallar' },
      { id: 'odette', name: 'Odette', title: 'Wetland painter', face: t(32), bird: 'wooduc' },
    ] },
  { id: 'chorus', name: 'Chorus Cup', level: 19, trophy: 'Golden Songcup', accent: '#FFC93C', accent2: '#E6D4FF',
    fantasy: 'Rhythm, song, display and flocking.',
    intro: 'Shh. The Chorus Cup isn’t about being loud. It’s about being on time. Impress me and you’ll make the album.',
    host: { id: 'wren', name: 'Wren', title: 'Dawn-chorus recordist', face: t(16), bird: 'eurwre',
      pre: 'Don’t rush. The best phrases have space in them.', mid: 'Listen…', win: 'That was worth recording. I mean it.', lose: 'Too loud, too soon. Come back when you can listen.' },
    rivals: [
      { id: 'duke', name: 'Duke', title: 'Jazz trumpeter', face: t(25), bird: 'comnig' },
      { id: 'odette', name: 'Grandma Odette', title: 'Retired opera singer', face: t(44), bird: 'eurbla' },
      { id: 'lucia', name: 'Lucia', title: 'Flamenco dancer', face: t(31), bird: 'norcar' },
    ] },
  { id: 'moon', name: 'Moon Cup', level: 25, trophy: 'Silver Moonlens', accent: '#B9A8FF', accent2: '#3A8FE0',
    fantasy: 'Listening, memory, sharp eyes and echoes.',
    intro: 'The Moon Cup is quiet work. Listen before you look. Look before you leap.',
    host: { id: 'hawkins', name: 'Old Hawkins', title: 'Ridge watcher', face: t(20), bird: 'grhowl',
      pre: 'The dark is full of sounds. Listen before you look.', mid: 'Steady…', win: 'Aye. You’ve got the patience of a heron.', lose: 'Close. Your eyes were working. Your ears weren’t.' },
    rivals: [
      { id: 'theo', name: 'Theo', title: 'Night-sky watcher', face: t(18), bird: 'tawowl' },
      { id: 'heron', name: 'The Heron', title: 'Silent marsh fencer', face: t(33), bird: 'greher' },
      { id: 'silas', name: 'Silas Crowe', title: 'Collector of black feathers', face: t(50), bird: 'carcro' },
    ] },
  { id: 'crown', name: 'Crown Cup', level: 34, trophy: 'The Aerie Crown', accent: '#E0483A', accent2: '#FFD23F',
    fantasy: 'Precision, sky tag, relay and the championship.',
    intro: 'You’ve come a long way. The Crown Cup is where I find out how far.',
    host: { id: 'merlin', name: 'Professor Woods', title: 'Grand finale', bird: 'eurrob',
      pre: 'You’ve come a long way. Show me how far.', mid: 'There it is.', win: 'The Circuit is yours. I couldn’t be prouder.', lose: 'Not yet. But you’re closer than you think.' },
    rivals: [
      { id: 'kaede', name: 'Kaede', title: 'Archery champion', face: t(26), bird: 'comkes' },
      { id: 'osei', name: 'Dr. Amara Osei', title: 'Migration scientist', face: t(13), bird: 'whiwag' },
      { id: 'viktor', name: 'Viktor Stahl', title: 'Chess grandmaster', face: t(21), bird: 'eurmag' },
    ] },
];

export const CUP_BY_ID = Object.fromEntries(CUPS.map((c) => [c.id, c])) as Record<CupId, Cup>;
export const cupUnlocked = (cup: CupId, trainerLevel: number) => trainerLevel >= CUP_BY_ID[cup].level;

const BASE: Record<CupId, number> = { hedgerow: 420, gale: 540, waterside: 620, chorus: 690, moon: 780, crown: 880 };

/** A rival's best on an event: grows with your trainer level, refreshed only every 5 levels. Never above 980. */
export function rivalScore(cup: CupId, rivalId: string, trainerLevel: number, gameId = ''): number {
  const band = Math.floor(trainerLevel / 5) * 5;
  const jitter = 0.92 + 0.16 * hash01(`${rivalId}|${cup}|${band}|${gameId}`);
  const grow = 1 + 0.035 * Math.max(0, band - CUP_BY_ID[cup].level);
  return clamp(Math.round(BASE[cup] * grow * jitter), 200, 980);
}
