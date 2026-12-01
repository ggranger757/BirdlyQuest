# The Flight Circuit

Twenty friendly mini-games for trainers and their birds, in five cups. Birds are athletes: they out-fly, out-sing and out-dazzle each other, and nobody gets hurt.

## Status (v1.56)

| Cup | Host | Events | Open now |
|---|---|---|---|
| Hedgerow (Lv1) | Pip | Nest & Nook · Beak & Berry · Egg Roll · Drumline | — |
| Gale (Lv5) | Captain Gale | **Windward Dash** · Thermal Ladder · Stoop · Pigeon Post | Windward Dash |
| Chorus (Lv10) | Wren | **Skyring** · Dawn Chorus · Courtship Stage · Murmuration | Skyring |
| Moon (Lv15) | Old Hawkins | Night Watch · Plumage Pairs · Hawk Eye · Echo Chase | — |
| Crown (Lv20) | Professor Woods | Hover Sip · Sky Joust · Aviary Relay · Champion’s Gauntlet | — |

Phases 0–2 of the master prompt are done (framework, the two flagships, hub, rewards, saves). Next: Phase 3 (Drag + Rhythm engines, the Hedgerow Cup, the rest of the Gale Cup on the Runner engine).

**Known gaps:** cup trophy and crown ceremonies (no cup can reach 8 stars yet); ghost replay drawing; per-event screenshots in `docs/screens/` (`docs/` is the Pages build output, so they would be overwritten).

## How to play

Aviary tab → **Flight Circuit**, or Trainer tab → **✦ Flight Circuit**. The featured event at the top changes at midnight. Pick a bird (Scout the loaner sparrow is always there), pick Rookie / Pro / Champion, and Take Flight.

- **Windward Dash:** hold anywhere to climb, let go to glide. Collect golden feathers, fly through rings and wind gates, tap BOOST when it glows. Finish first.
- **Skyring:** tap as a beak crosses its star. The white ring shrinks onto the star at the exact moment. Five perfects bring a Constellation Moment.

## Architecture

```
src/core/arcade/        pure, headless, seeded (no DOM, no clock, no Math.random)
  types.ts              GameMeta, SimSetup, Sim, InputFrame, RunResult…
  games.ts              the 20-event registry (metadata only)
  cups.ts               cups, hosts, Circuit Board rivals, rivalScore()
  scoring.ts            normalisation, medals, Second Winds, prize table
  rng.ts                mulberry32 + FNV hash
  engines/runner.ts     race engine: safe-lane course, pickups, boost, rivals
  engines/orbit.ts      orbit engine: star gates, time-based judgment, Moments
  games/*.ts            one small file per event (config only)
src/app/arcade.ts       recordArcadeRun(), featuredGame(), rivalOfDay(), circuitTeam()
src/ui/arcade/          lazy-loaded with React.lazy
  Arcade.tsx            hub → detail → VS → play → results
  GameShell.tsx         canvas, fixed 60 Hz loop, pause, tutorial, 10 Hz HUD
  input.ts              pointer + keyboard → InputFrame
  render.ts             cached bird atlas (drawImage), particles
  parallax.ts           scene layers, LRU of 3
  draw-dash.ts, draw-sky.ts
  arcade.css
scripts/arcade-balance.ts   bot calibration (fails if bands drift)
tests/arcade.test.ts        registry, scoring, determinism, safe lane, rewards, saves
```

**Rules for engines:** an engine gets a `SimSetup` (difficulty, tuning, seed, Second Winds, affinity, assist, window bonus) and exposes `update(dt, input)`, `hud()`, `done()` and `result()`. It never touches React, the DOM, the store or the clock, and it reports juice as `state.fx` events that the drawer drains each frame (sound, haptics, particles).

**Level ramp:** `levelRamp(level)` (0 at Lv1, 1 at Lv50) is passed in `SimSetup.level`. Each engine reads it to speed up and tighten its course (`raceTable()` in runner.ts; the tab override in orbit.ts). New engines should do the same.

**Scoring:** raw → `round(1000·raw/max)` clamped 0–1000 → × 1.00 / 1.08 / 1.16 → stars at 300 / 550 / 800. Birds never multiply score.

## Adding an event

1. Set `playable: true` on its entry in `src/core/arcade/games.ts` (copy, fact, rainbow and tuning are already there).
2. Write `src/core/arcade/games/<id>.ts`: build the sim from an engine (reuse one if you can).
3. Add a drawer in `src/ui/arcade/` and a case in `makeEngine()` in `GameShell.tsx`.
4. Add a bot to `scripts/arcade-balance.ts` and tune until it passes.
5. Add a smoke test. When all four events of a cup are playable, the cup's level gate turns on by itself.

## Balance (40 seeds per row, final score)

```
                 average p50   good p90   expert p50
Windward Dash  R     617         807         ~830
               P     599         778         870
               C     589         771         875
Skyring        R     610         940        1000
               P     440         900        1012
               C     393         831        1035
```

Run it: `npx esbuild scripts/arcade-balance.ts --bundle --platform=node --outfile=/tmp/bal.js && node /tmp/bal.js 40`
