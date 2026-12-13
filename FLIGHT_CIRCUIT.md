# The Flight Circuit

Twenty-four friendly mini-games for trainers and their birds, in six cups. Birds are athletes: they out-fly, out-sing and out-dazzle each other, and nobody gets hurt.

## Where it lives

Aviary tab → **Flight Circuit**. The Trainer card also has a ✦ Flight Circuit shortcut.

## The events (24 in six cups since v1.66)

| Cup | Host | Events (unlock level) |
|---|---|---|
| Hedgerow | Pip | Flycatcher (1) · Windward Dash (1) · Berry Volley (3) · Beak & Berry (5) |
| Gale | Captain Gale | Skyring (7) · Thermal Ladder (8) · Stoop (10) · Pigeon Post (11) |
| Waterside | Marlo | Kingfisher Dive (13) · Glacier Glide (14) · Stork Stack (16) · Feather Pop (17) |
| Chorus | Wren | Drumline (19) · Dawn Chorus (20) · Courtship Stage (22) · Murmuration (23) |
| Moon | Old Hawkins | Night Watch (25) · Plumage Pairs (27) · Hawk Eye (29) · Echo Chase (31) |
| Crown | Professor Woods | Hover Sip (34) · Sky Joust (37) · Aviary Relay (41) · Champion’s Gauntlet (45) |

**Music:** each event has its own track. The owner's tracks in `public/music/battle/` rotate through the events in cup order, so no two events in a cup share one. The Gauntlet always gets `elven.mp3`. To spread them further, add files and list them in `TRACKS` in `GameShell.tsx`.

## Hints (the coach)

In Assist mode, each event's flawless calibration bot also runs during play as a coach. Its inputs are never applied. A glowing finger shows where and when it would tap, hold, drag or swipe. With Assist off there are no hints (v1.59).

## Round length and the finish

Every event runs about a minute or more: Flycatcher and Berry Volley run 70 s, and Stoop has 8 dives (about 53 s). In a clocked event the last five seconds count down big on screen. Every run ends on a 1.5 s **TIME!** (or **FINISH!**) moment with a whistle before the results.

## Difficulty

There is one course for everyone. It starts at a normal pace and grows with your trainer level (`levelRamp`: 0 at Lv1, 1 at Lv50):

- **Speed:** up to +20%.
- **Timing windows:** up to −22%.
- **Density:** up to +30%.
- **Per-event extras:** narrower gaps, faster rivals, quicker drift and sharper opponents.

Higher course levels pay up to ×1.10. Assist mode (wider timing, smaller bumps, one extra Second Wind) is always available.


## Architecture

```
src/core/arcade/            pure, headless, seeded (no DOM, no clock, no Math.random)
  types.ts                  GameMeta, SimSetup, Sim, InputFrame (tap / hold / swipe / travel), GFx juice events
  games.ts                  the registry (metadata, copy, facts) and UNLOCK levels
  cups.ts                   cups, hosts, Circuit Board rivals, rivalScore()
  scoring.ts                normalisation, medals, Second Winds, levelRamp, levelBonus
  sim.ts                    Base state, judge(), pace/win/dense, bots, calibrated()
  registry.ts               every event: make(setup) + bot
  engines/runner.ts         Windward Dash, Pigeon Post (courier mode)
  engines/orbit.ts          Skyring
  engines/callresponse.ts   Dawn Chorus (pads), Courtship Stage (swipes)
  engines/relay.ts          Aviary Relay, Champion's Gauntlet
  games/*.ts                the other events, one file each
src/app/arcade.ts           recordArcadeRun(), featuredGame(), rivalOfDay(), eventOpen(), circuitTeam()
src/ui/arcade/              lazy-loaded
  Arcade.tsx                hub → detail → VS → play → results (+ ceremonies)
  GameShell.tsx             canvas, fixed 60 Hz loop, pause, tutorial, 10 Hz HUD
  sprites.ts                all Circuit pixel art (pixel kit → cached canvases, blitted at 2×)
  kit.ts                    shared drawing kit (juice → sound/particles/labels)
  drawers.ts, draw/*.ts     one drawer per event
scripts/arcade-balance.ts   bot calibration across all events
```

**Engine rules:** an engine receives a `SimSetup` and exposes `update(dt, input)`, `hud()`, `done()` and `result()`. It never touches React, the DOM, the store or the clock. Juice is reported as `state.fx` events.

**Scoring:**
1. Normalise: `round(1000 · raw / ceiling)`, clamped to 0–1000.
2. Apply the bonus: × 1.08 × `levelBonus`.
3. Award stars at 300 / 550 / 800.

The ceiling is what a flawless bot scores on the same seed (`calibrated()`), times a per-event factor. Relays, Sky Joust and Berry Volley use fixed ceilings.

**Art:** every object comes from `sprites.ts`, built with the shared pixel kit and blitted at whole-number scales. Rings, lines and arcs use the 2-px grid helpers (`pring`, `pline`, `parc`, `pdisc`). Don't draw anti-aliased vector shapes in a drawer.

## Adding or tuning an event

1. Write `games/<id>.ts` with `create(setup)` and a bot. Use `base`/`judge`/`tick` from `sim.ts`, and `pace`/`win`/`dense` so the level ramp applies.
2. Register it in `registry.ts` and give it a drawer in `drawers.ts`.
3. Run `npx esbuild scripts/arcade-balance.ts --bundle --platform=node --outfile=/tmp/bal.js && DIFF=pro node /tmp/bal.js 16`. Tune the game or its `factor` until the bands pass. Check `LEVEL=50` too.
