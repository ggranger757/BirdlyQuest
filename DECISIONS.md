# Decisions

One line per meaningful choice, with the reason.

- **Stack: React 19 + TS + Vite + vite-plugin-pwa, no PixiJS/Zustand/TanStack/Dexie/Supabase.** Static GitHub Pages hosting; Canvas 2D is plenty for 32×32 sprites; a 40-line store with useSyncExternalStore + idb-keyval keeps the shell at ~137 KB gz.
- **No backend.** GitHub Pages is static; accounts, sync, RLS, push notifications and community challenges are out. ONB-8 "Save your journal?" became a backup-file prompt; the offline "N waiting to sync" chip became "saved on this phone".
- **Palette slot mapping by nearest default colour, not luminance sort (PIX-5).** Luminance sort paints robins grey; pulling each species slot toward its nearest photo cluster plus a global light shift keeps anatomy readable while the photo still decides the colours.
- **Sprites stored as 17 palette indices, frames regenerated deterministically.** Tiny storage, byte-identical on every device; `spriteHash` of frame 0 is kept for audits.
- **Ink reserved for outlines; big black areas render as Plum.** Black birds otherwise vanish on dark pages.
- **Window Mode species are filed as verified without a confirm sheet.** The game spawned the bird, so it is not a silent guess; keeps first catch at 6 taps.
- **Window Mode palette comes from a clean plate (bird + scene average colour), the photo is the real scene crop.** Painted backgrounds would otherwise bleed into sprite colours.
- **Craft badges count Field Mode photos only.** Window-mode Fieldcraft is partly synthetic (focus/patience), so it can't farm photo badges.
- **"Not sure — identify later" instead of "you tell me".** There is no ID model; the honest copy says what happens.
- **Hotspot/county badges re-expressed as patch/habitat badges.** No coordinates are stored, so hotspots and counties cannot be known.
- **Call player links to Xeno-canto instead of embedding audio.** Recordings need per-file licences and an API key.
- **Reference photos from iNaturalist (user request).** Only CC-licensed default photos, always attributed; cached by the service worker for offline.
- **Owner-supplied layered backgrounds replace procedural scenes (user request).** 14 sets mapped to habitat × day phase; procedural pixel props (branches, wire, feeder, post) give birds perches in every scene. The art is outside FIELD 32 by owner choice; sprites and props stay in FIELD 32.
- **UI theme: near-black neutrals with a neon yellow-green primary (#C6FF1A) (user request).** Sprite palette unchanged; "gold" badge tier and Legendary rarity keep FIELD 32 Sun.
- **Mobile-only layout.** The app is a 480 px column; desktop shows a note to open it on a phone.
- **Sun times from region centroid (NOAA approx.) placed relative to solar noon.** Fixes sunsets that wrap past UTC midnight; tested across longitudes.
- **No decorations (user request).** Feathers are spent on feeder food only; extra Aviary scenes open at 10 species.
- **One job per tab (user request).** Explore = find birds (full-screen map + pull-up drawer), BirdDex = collection, Snap = camera, Aviary = care (Birds · Feeder), Trainer = progress (Quests · Badges · Lenses · Bird list). Quests live only in Trainer; alerts surface where action is needed.
- **Discovery language (user request).** Birds are found and discovered, never caught: "Discovered!", the Snap Lens records a bird's likeness while the real bird flies on.
- **Owner-supplied sound clips** for purchases, new BirdDex entries, level-ups/badges and the Snap Lens throw; long jingles duck the music.
- **Professor Merlin (owner art) is the only guide.** Merlin (a real small falcon) leads onboarding, runs the Feed Store and the quest board. Rowan the druid was removed at the owner's request.
- **Bird Homes unlock by trainer level.** 51 owner-supplied scenes (Glacier lake removed); 4 at Lv 1, then 2 per level to Lv 25. Trainer level = 1 + floor(sqrt(XP/30)), finer than the 9 ranks so there is always an unlock in reach.
- **Map tiles: OpenStreetMap.** CARTO basemaps began requiring an API key; OSM standard tiles need none (with OSM France as a fallback).
- **Music only on the title and onboarding.** In-game music is opt-in (Settings → Music during play).
- **Main theme is a streamed song.** Kept out of the install precache (2 MB) and cached on first play; it pauses/resumes across screens and ducks under jingles.
- **Plain-language bird groups.** Songbird, Crow family, Bird of prey… replace invented type names; BirdDex filters are All/Found/Missing + group + where.
- **Live data needs no login.** iNaturalist read endpoints are public with CORS `*`; Explore shows a live status, refreshes every 5 minutes, lists the latest nearby reports, and Settings has a live-data check.
- **Sound only while the app is on screen.** All audio pauses on visibilitychange/pagehide and resumes on return.

- **Snap Lenses boost Snap Power.** Five lenses (Ripple free +0; Bubble +5, Ember +10, Arcane +15, Phantom +20, bought with Feathers) add to the photo score of camera shots (capped at 100), which raises XP. Each also tints the capsule and plays an owner-supplied fx sheet when a bird is recorded, replacing the old explosion. Viewable and switchable on the Trainer page and in Merlin's Shop.
- **Merlin's guided tour** runs once after onboarding (and on first launch of this version for existing players). It spotlights the real UI on each tab; skippable, keyboard-operable (Esc, arrows) and replayable from Settings.
- **Snap Power is explained where it appears** (onboarding, the result dialog, and the label on the info box): it is the photo score out of 100 and only affects XP.
- **Colour themes:** Neon (default), Dusk, Ember and Field guide (light). Each passes axe-core colour-contrast on every main screen (WCAG 2.1 AA, Section 508).
- **Identification is a skill moment.** Picking a candidate opens a side-by-side compare (your photo vs a CC reference photo + short description) before confirming; "Try next" flips through the shortlist.
- **First win, fast.** The first discovery pays double XP and Feathers. "It flew off? Log it without a photo" records a seen-only sighting (4 Feathers, 0.25× XP) that marks the BirdDex cell as seen but never counts as discovered or joins the Aviary.
- **BirdDex chapters** (Backyard 12, Park & Woods 20, Water 15, Hunters 10, and a monthly "specials" set from iNaturalist month counts) give finishable goals with Feather rewards; the whole-region total is secondary.
- **One progression number.** Level (1 + √(XP/30)) is primary; rank names are titles. Snap Power shows as a grade (S ≥90, A ≥75, B ≥55, C ≥35, D).
- **Just-in-time help.** Merlin shows a one-time tip on each tab and in the camera; the full 12-step tour only runs from Settings → Replay.
- **Shop everywhere.** The Feather counter opens Merlin's Shop as its own screen.
- **Missions** turn the freshest nearby sighting of a bird you still need into a 3-hour goal (+25 XP, +25 Feathers), with walking directions via Google Maps.
- **Pets you can touch; hunger that forgives.** Tapping a bird makes it hop and chirp and shows its HP and mood; each bird gives 3 Feathers once a day. After 20+ hours away, Merlin feeds weak Aviary birds back to 50 HP and says so.
- **Settings diet.** Grid, reference photos, live-data check, sprite lab and diagnostics live under Advanced. Diagnostics shows a local player-journey summary (no data leaves the phone).
- **BirdDex is a field guide.** Goals (chapters) → look-up search → All / Found / To find → a sticky group index → one section per bird group with a found count. Unfound birds show their name (a guide you can look things up in), as a silhouette. "Life list" is now "Bird list".
- **Equal heights on every row.** BirdDex cards are a fixed 4-row grid (number / art / name / footer); chapter cards, pantry tiles, button pairs, Explore cards, Bird Home and theme cards stretch to the tallest item in their row.
- **Pixel food icons** replace emoji so Seed Mix, Berry Mash and Mealworm Tub match the art style on every phone.
- **Missions can be declined.** "Not now" hides mission offers for 2 hours, and that species is not offered again that day.
- **Bird Homes live on the Aviary page** as a horizontal strip (no extra "Change" step); the chosen home is centred, locked homes show the level they unlock at.
- **Sheets render at the app root** (React portal) so they always sit at the bottom of the screen, even when the page behind them is scrolled.
- **Fun facts are sourced, never generated.** Tapping a bird shows the curated BirdlyQuest fact for its species, then whole sentences from its Wikipedia summary (via iNaturalist), one per tap.
- **The partner is a pet too.** It has HP, gets hungry, eats from the feeder and is cared for by Merlin's welcome-back feeding, so its HP bar shows above it like every other bird.
- **Birds can be named.** Right after a discovery (optional field) or any time from the Aviary list (✎ Name). Names show in the Aviary, its labels, the Bird Box and meal messages; the species name stays alongside.
- **35 Snap Lenses in four tiers** (Common Lv1, Rare Lv4, Epic Lv8, Legendary Lv12; +0 to +30 Snap Power, 0–600 Feathers). Effects reuse the five owner fx sheets with CSS colour filters and eight layouts (single, double, ring of 3, ring of 6, swarm, rain, orbit, rainbow).
- **Feathers read as money.** A gold pixel feather marks every balance and price; the counter says "Feathers"; Merlin's Shop opens with your balance, "Feathers are BirdlyQuest's money" and a How-to-earn list; Merlin explains it in onboarding.
- **Bug sweep:** a scripted run through ~55 screens and states in all four themes checks JS errors, failed requests, broken images, sideways overflow and axe a11y rules (contrast, names, labels). Fixes from it: Escape closes the badge pop-up, tier colours are theme-aware, page subtitles wrap instead of truncating.
- **Lens bodies differ by tier** (Common grey capsule, Rare steel body with silver handles, Epic purple winged body with a gem, Legendary gold crowned body with rubies and a glow), and every lens above the starter adds a pixel-particle burst in its own shape and colours (drops, leaves, hearts, snowflakes, stars, bolts, diamonds, sparkles, rings, feathers).
- **Default Bird Home is day/night:** Sky meadow by day, Mountain dusk at dusk and night. New homes from the owner: Sky meadow (Lv1), Crimson castle (Lv9), Moonlit keep (Lv13), Ivy chapel (Lv17). The strip is ordered by unlock level.
- **Birding spots on Explore:** iNaturalist community places near you (parks, refuges, preserves, wetlands…), filtered to nature places, ranked by research-grade bird species recorded there, with map pins, "often seen" birds and walking directions. Cached for a day per area; no new services or keys.
- **Explore drawer has one size.** The All / Less toggle (and the expanding handle) was removed; each tab scrolls inside the drawer.
- **Camera fills the screen.** The live view uses the full height; Likely birds (one compact row), zoom / shutter / Import and "It flew off?" float on a gradient over the bottom. A square frame shows exactly what is captured (the crop is mapped from the on-screen frame back to video pixels, including software zoom). Merlin's camera tip sits at the top.
- **Sky meadow trimmed** to its scenery band so the mountains and clouds sit in the Aviary view instead of being cropped off.
- **New players start with two Bird Homes** (Sky meadow and Mountain dusk, the default day/night pair); every other home unlocks one level later than before (Lv2–Lv26). Camera Likely cards are larger (photo, name, sprite) and the camera shutter is 64px.
- **Page headers:** title and actions (Feathers, settings) share one line; the subtitle runs full width underneath so it does not wrap.
- **In-season birds are cards** on the Likely tab (up to 8, same card as Likely), above the Likely list.
- **Explore cards never clip names:** cards are 112px wide with room for three lines; names wrap in full and every card in a row stretches to the same height.
- **Camera zoom and brightness work the same way.** Matching vertical rails, with zoom on the left and brightness on the right. Drag up for more and drag down for less. Double-tap a rail to reset it, and arrow keys work too. On the live view itself, a one-finger drag up or down zooms, a pinch zooms, and a tap still focuses. Zoom is continuous (log-scaled): it uses the camera's own zoom where the phone exposes one (capped at 10×) and software zoom up to 4× where it doesn't. A large readout shows the value while you change it. Hardware updates are coalesced so a drag never queues dozens of `applyConstraints` calls.
- **Likely birds are tappable in the camera.** Tapping one slides a bird card over the bottom of the screen: reference photo, rarity, whether you've found it, size, groups and a fact. Swipe or use ‹ › to move between the five Likely birds. The camera keeps running above the card, so getting back is instant: the big "Back to camera" button, a tap on the live view, a swipe down, Esc, the top-bar arrow, or the phone's Back gesture. A small back-guard in `nav.tsx` makes Back close the card instead of the whole camera. "Full field guide page" opens the species page on top, and Back returns to the card with the camera still live.
- **The camera bird card always shows the real bird.** Tapping a Likely bird is an explicit request, so the card fetches the CC-licensed iNaturalist photo even when passive reference photos are switched off in Settings. Photos for all five Likely birds are fetched and decoded when the camera opens. The small square (usually cached already) shows at once and the full-size photo fades in over it. Live species fall back to their own iNaturalist photo. If there is truly no photo, or the phone is offline, the card says so and offers "Try again" (offline retries automatically on reconnect). It never substitutes a pixel sprite for the real bird.
- **Brightness is a button; the zoom gauge stays (v1.16, user request).** The brightness slider was removed. The button where the zoom button used to be (left of the shutter) steps brightness 0 → +1 → +2 → −1 → 0 and lights up when brightness isn't 0. Zoom stays on the left gauge, by dragging or pinching on the live view. The bottom controls were slimmed down (smaller Likely cards and shutter, tighter spacing), from about 190px to about 150px, to give the camera view more room.
- **Import left, brightness right; the zoom gauge hides until used (v1.17, user request).** The gauge is invisible (and not touchable) until you touch the live view or zoom. It stays while your finger is on it and fades out about 1.6s after the last touch. Keyboard focus also reveals it. Drag-to-zoom and pinch on the view work whether or not it's showing.
- **BirdDex goals are a quest board; the currency is "Feather Coins" (v1.18, user request).** Each goal card has its own colour and pixel emblem, a "N to go" line, and a row of the goal's birds (found ones in colour, missing ones as silhouettes). It also has a segmented progress bar with three star milestones (a third, two thirds, all) and a treasure chest. The chest is locked while you're collecting, glows and bobs once the goal is complete, and bursts Feather Coins when opened. Ribbons mark "Next goal", "Complete!" and "Mastered". Rewards and claiming are unchanged. Every player-facing "Feathers" now reads "Feather Coins". Code names (`feathers`, `FeatherChip`) and real-bird feather descriptions are unchanged.
- **Field Guide headings are typewriter, not pixel (v1.19, user request).** In the Field Guide theme, headings (screen titles, section titles, goal names, bird-card names) use Courier semi-bold (600) with letter-spacing −0.05em, so Courier's wide monospace letters sit closer together. It matches the theme's Courier body text. Other themes keep the Silkscreen pixel headings. The camera's zoom hint also moved up into the top ~28% of the view.
- **Field Trials: friendly, bird-true contests (v1.20, user request).** Reached from the Aviary. Rounds are what real birds compete at: **Song-off** (song variety), **Display** (plumage and courtship), **Sky race** (speed and wingspan) and **Forage** (clever food-finding). Stats come from biology: an archetype base, adjusted by family (mockingbirds and wrens sing, cardinals and wood ducks dazzle, falcons and swallows fly, crows and chickadees forage), by wingspan for Sky, and by a few famous species. Training (the bird's level and photo quality) adds at most about 28, so biology still decides most rounds. Each round adds a ±8 roll. A margin of 25 or more is a "Critical!". You see the rival's three contests up front and choose which bird enters each one (each bird once; with fewer than three birds, your best may repeat). Your partner bird can compete, so new players can try it straight away. The ladder has 6 rivals (Pip → Wren → Captain Gale → Mara → Old Hawkins → Professor Merlin), with rival birds drawn from your region. The first win pays the full prize (25–120 Feather Coins plus XP). Rematches pay 5 coins and 15 XP, three times a day. Losing costs nothing, and birds never lose health. Assets come from the owner's pack. Backgrounds reuse the nature scenes already in the app (pine forest, sunrise tree, mountain dusk, valley pond). Effects are a sound wave and ring (Song), a glitter orb and star burst (Display), a wind gust (Sky), leaves (Forage), a fiery blast (Critical) and a nova ring (round win). There are 11 sounds. The pack's character sprites were not used because they all carry weapons.
- **Field Trials v2: Pokémon-style turn-based battles (v1.21, user request).** This replaces the watch-only lineup show. Each turn you choose **Perform** (four moves), **Bag** (pantry food: Seed Mix +20 Spirit, Berry Mash +½ Spirit, Mealworm Tub flair +2; uses up the bag), **Birds** (switch; costs your turn) or **Run** (no penalty). **Spirit** replaces HP: being outshone drains it, and at 0 the bird "flies off to rest", so it's never framed as damage. Each bird's **type** is its best style. The type chart is a loop (Song > Display > Sky > Forage > Song) with ×2 "super impressive" and ×½ "not very impressive" messages. There's a 1.25× same-style bonus, a 1/16 "show-stopping" critical, accuracy misses, and limited uses per move. Moves come from the bird's style ladder (stronger at Lv10 and Lv20), plus one move in its second style and a signature move: Alarm Call (lowers rival flair), Courtship Dance (+2 flair), Updraft (+1 composure) or Preen (heal). Damage uses a Pokémon-like formula. Attack is natural ability plus photo quality ÷ 8. The rival AI picks the best expected move, with some randomness, heals when low, and sometimes opens with a boost. Parties are up to 3 birds; rivals bring 1–3. Rival levels track your party (`max(base, avg × (0.78 + tier × 0.05))`). Simulated win rates for a basic player at Lv12: Pip 100%, Wren 98%, Gale 95%, Mara 85%, Hawkins 3%, Merlin 0%. At Lv18, Hawkins 43% and Merlin 17%. That's a deliberate gym-style progression, and it's easier with switching, items and status moves. Winning while the prize still pays levels up every bird that took part (+1, max 50). The layout follows the classic battle screen: rival top-right on a platform, your bird large at bottom-left, cream info boxes with Lv, type, party balls and a Spirit bar, a typewriter text box (tap to advance), and a 2×2 command menu (red, yellow, green, blue), plus a VS intro splash. Each rival has a home backdrop (valley, pine, palm shore, sunrise tree, mountain dusk, misty wood).
- **Field Trials v3: Step Quest-style battles with a modern HUD (v1.22, user request).** The v2 Pokémon-style menus were confusing and slow, so this replaces them with one tap per turn and every button explaining itself:
  - **Quick move:** always ready. It's named for the bird's style (Chirp, Show Off, Swoop or Peck).
  - **Signature skill:** a real talent with a one-line effect and the fact behind it. It recharges for a turn. Examples: a hawk's Stoop Dive (often critical), a chickadee's Seed Cache (heals), a woodpecker's Drum Roll (3 hits), an owl's Silent Flight (goes through Guard), a duck's Waterproof (heals and shelters), a heron's Patient Stalk (next move ×2.2). 15 skills, mapped by family, then archetype.
  - **Guard:** blocks 60% of the next hit.
  - **Snack:** pantry food. Seed Mix +30% HP, Berry Mash +60%, Mealworms +40% power for 3 turns.
  - **Super:** a gauge that fills as you act and as you're hit; a ×3 hit that can't miss or be guarded.
  - **Run away.**
  - **The rival:** quick move, its own signature skill, a guard when low, and every 4th turn a **Big Move it announces a turn ahead** (red "Guard!" banner).
  - **Pace:** HP replaces Spirit. When a bird rests, the next one flies in automatically (no manual switching). No type chart. A turn timer applies after your first battles (12s for Pip, down to 7s for Merlin; timing out passes your turn). 25% of timed battles open with an ambush.
  - **Balance (simulated):** smart play (skill when ready, guard Big Moves, Super when full) beats quick-move spam by a wide margin. Merlin at Lv12: 76% vs 3%. A 3-vs-3 battle takes about 9 taps.
  - **First battle:** a guided 7-step tutorial with Merlin that spotlights each button and waits for you to use it (HUD → quick → skill, with its real fact → Guard against a scripted Big Move → Snack → Super, gauge filled → timer). There's no timer, and the rival has ×2.6 HP so the lessons fit.
  - **Challenges:** after you log a new species (from your 2nd bird on), there's a 40% chance a wandering birder challenges you, at most once a day. The new bird leads. The win prize is 15 Feather Coins, 30 XP and +1 level for the birds that took part. The prompt waits until badge pop-ups are dismissed.
  - **Battle music:** plays `public/music/battle.mp3` when present (with Music on), otherwise the built-in chiptune battle theme. The previous music is restored after.
  - **Layout:** glass HUD capsules (name, Lv, HP bar with trailing damage, rolling numbers, party pips), a ring timer, floating damage numbers, a glowing Super bar, 2×2 action cards and a "Battle mode" title card. Bird and platform now share one anchor, so rival birds stand on their platforms instead of floating. All labels are single-line with ellipsis. Scanned at 320px and 390px in both themes with the real pixel font, with no overflow.
- **Battle mode in the app's own style, with real battle music (v1.23, user request).** The Field Trials screens now use the app's components and theme tokens instead of a separate look:
  - **Components:** `.btn` (square, 2px black border, hard shadow), `.panel`, the cream `.dialog` box for battle messages and Merlin's tutorial, square HUD panels, segmented meters, and steps()-based retro animations.
  - **Fonts:** labels use `--lbl`, which is Silkscreen, or Courier semi-bold in the Field Guide theme. Colours follow the active theme.
  - **HP panels:** a `minmax(0, 1fr) auto minmax(0, 1fr)` grid so both always fit. Under 360px wide they get tighter padding and smaller names, and the "HP" suffix is hidden. Under 700px and 600px tall, the birds scale down and the tray compacts.
  - **Verified:** at 320×568, 360×640, 390×844 and 430×932, in both themes, both HP panels sit on screen, the tray is fully visible and nothing overflows.
  - **Battle music:** the owner's 7 tracks are in `public/music/battle/`: Pip default-1, Wren battle-6, Captain Gale battle-4, Mara default-3, Old Hawkins battle-8, Professor Merlin elven, and wandering birders rotate through battle-2/8/6 and default-1. They play when Music is on in Settings, the previous music resumes afterwards, and the chiptune battle theme is the fallback.
- **Rival trainer portraits and RPG-style move names (v1.24, user request).**
  - **Portraits:** the owner's 60 trainer portraits are in `public/trainers/` (trimmed to a common frame, 128×192, quantised; 756KB total instead of 6MB). Cast: Pip t002, Wren t016, Captain Gale t023, Mara t024, Old Hawkins t020 (recast in v1.24.1 and again in v1.25 as the owner refreshed the set). Professor Merlin keeps his own sprite as the mascot. Wandering birders get one of the other 55, picked by the challenge's id.
  - **Where they appear:** the rival ladder (greyed when locked), the party screen, the battle intro card, the result quote, and the challenge pop-up (portrait vs your new bird).
  - **Rival speech:** whenever the rival speaks in battle (opening line, sending out their next bird, conceding or gloating), the dialogue box shows their name tag and portrait with the line in quotes. Narration stays plain.
  - **Move names:**
    - Quick: Echo Chirp, Glimmer Wing, Gale Wing, Quick Peck.
    - Super: Symphony Burst, Prismatic Dance, Tempest Dive, Harvest Frenzy.
    - Rival Big Moves are named per style (Thunder Chorus, Radiant Plume, Cyclone Dive, Feast Storm) and announced as "…is powering up Cyclone Dive! Guard!".
    - Signature skills (each still tied to its real-life fact): Daybreak Aria, Mirror Mimic, Prism Flash, Falcon Stoop, Crow's Gambit, Hidden Cache, Thunder Drum, Phantom Glide, Hyper Hover, Homing Comet, Aero Ace, Zen Stalk, Aqua Shield, Plunder Dive, Flock Rally.
- **Battle mode v1.25: growth, matchups, swapping and Trial Tickets (owner asked to enhance battle mode, and for birds to grow stronger and learn skills as players level up).**
  - **Birds learn moves as they level up** (birds level when they win):
    - Lv12: a style Technique fills the 4th move slot. Rally Anthem (Song) powers up for 3 turns; Mirage Veil (Display) makes the rival likely to miss and heals 15%; Tailwind Strike (Sky) never misses and adds 25% Super; Second Helping (Forage) heals 35%. Each recharges over 3 turns. Before Lv12 the slot shows locked with "Learns at Lv12", so players always see what's coming.
    - Lv20: the quick move upgrades (Sonic Trill, Dazzle Wing, Razor Gale, Fury Peck), ×1.3.
    - Lv30: the signature skill is mastered (name gets "+", 30% stronger; Zen Stalk ×2.6, Aqua Shield heals 35%).
    - Lv40: the Super becomes an Ultra move (Maestro Symphony, Aurora Showcase, Hypersonic Dive, Grand Harvest), ×1.2.
    - The party picker shows each bird's next move and level. The result screen announces what a bird learned when it levels up.
    - Rival birds follow the same rules, so later rivals use Techniques too.
  - **Trainer Bond:** +1% HP and power per trainer level after the first, capped at +30%. It's shown on the ladder, the party screen and the trainer level-up message, so leveling up as a player makes your birds stronger.
  - **Style matchups:** Song > Display > Forage > Sky > Song, each with a bird-true reason. A strong matchup is ×1.3, a weak one ×0.77, flagged as "Strong!/Weak…" on hits. Moves show ▲ Strong / ▼ Weak tags, and the party picker marks birds as ▲ Good pick or ▼ Risky against the rival's team. This adds real decisions to party order and swapping.
  - **Swap:** a Pokémon-style switch that uses your turn. Snack, Swap and Run moved to a row under the 2×2 move grid; the swap list shows HP and the matchup.
  - **Trial Tickets** (answers the owner's "users shouldn't battle whenever they please"):
    - Every rival battle or rematch costs one ticket.
    - Each logged bird earns one, capped at 5. Existing players start with 3.
    - The tutorial battle and wandering-birder challenges are free.
    - Shown on the ladder, the party button and the catch screen ("You earned a TRIAL TICKET!").
    - A "How it works" panel on the ladder explains tickets, matchups, growth and Bond.
- **Lenses (v1.25, owner request):**
  - The Legendary tier is removed. Owners are refunded each retired lens's price in Feather Coins on load and switched back to a lens they still own.
  - Rare lenses each have their own colour on the whole capsule body, with the hues spread out so no two look alike.
- **Battle mode v1.26: Pokémon / Final Fantasy battle flow (owner: battles felt unengaging, some taps didn't register, rival lines vanished too fast, intro portrait was cropped).**
  - **Lost taps fixed:**
    - Root cause: move buttons were a component declared inside the battle render, so every re-render rebuilt them. The 10-per-second turn timer made taps between press and release vanish.
    - Buttons are now plain render output, and the turn timer is removed (as in Pokémon; reading time matters more). FIGHT opens in about 65ms in testing.
  - **Command menu:** FIGHT / BAG / BIRDS / RUN.
    - FIGHT shows four moves with PP: quick move ∞; signature skill 5 PP; Technique 3 PP, or locked until Lv12; Guard ∞.
    - The header says who is faster and the style matchup.
    - The Super is a Final Fantasy-style **Limit** gauge above the menu.
  - **Turn order:** the faster bird acts first. Speed comes from flying ability plus level.
    - Guard, Bag, Birds and Run always go first, like Protect, items and switching.
    - A bird knocked out before it acts doesn't act.
    - Cooldowns are replaced by PP; out-of-PP or invalid moves don't use the turn.
  - **Readable text:**
    - Narration stays up for about 0.65–1.9s depending on length, and a tap skips it.
    - Rival speech waits for a tap (▼). This covers the opening line, sending out the next bird, and the win/lose quote.
    - "X uses Y!" now appears before the move animation.
    - A LOG button shows the whole battle's text, including everything the rival said.
  - **Status chips** under HP: PWR▲, PWR▼, FOCUS, SHIELD, DAZED.
  - **Intro:** "Rival Wren wants to battle!" with the full 2:3 portrait (no square crop).
  - **Ticket copy:** the ticket count is now a chip that shows or hides a one-line explanation (remembered). It replaces the longer paragraphs on the ladder, party screen and in How it works. The catch-screen line is shortened to "+1 TRIAL TICKET (n/5)".
- **Bird sprites rebuilt from the owner's 32-bit sprite sheet (v1.27, owner request: "all birds replaced by these birds… fluid flying animation and attack").**
  - **Source:** the sheet's 34 sprites (32×32) are in `tools/birds/sheet.png`. `tools/birds/export.py` turns them into `src/core/pixel/birdart.ts`, and the export is reproducible.
  - **Outlines:** the sheet uses 5 outlines (songbird, duck, goose, gull, hovering hummingbird). Each is labelled into body parts. Shading is the median per-pixel lightness offset across all sprites in the group, so recoloured birds keep the artist's lighting.
  - **New shapes:** I drew bases for raptor, owl, heron and guineafowl in the same style. Variants cover the rest: heavy-billed crows/jays, doves, thin-billed warblers, long-billed starlings and mynas, decurved sunbirds and hoopoe, long-tailed wagtails and tits, chisel-billed woodpeckers, parrots, kookaburra, loon, plovers, ibises and short-billed egrets. That makes 25 forms. Live iNaturalist species are mapped by family, then archetype.
  - **Species on the sheet** (Robin, Cardinal, Goldfinch, Oriole, Waxwing, Junco, House Sparrow, Red-winged Blackbird, Tufted Titmouse, Mallard, Canada Goose, Ring-billed Gull, Ruby-throated Hummingbird):
    - They render the owner's pixels exactly (tested).
    - Photo tint and colour morphs shift those originals in Lab.
  - **Every other species** is recoloured from its field-guide colours, with markings (cap, crest, mask, bib, cheek, nape, wing bars, eye ring) and patterns placed in marking zones on each base.
  - **Animation:**
    - All frames are generated from the base: head-bob idle, blink, tail flick, peck, hop.
    - A new **8-frame eased wingbeat** comes from a wing generator anchored at each shape's shoulder. The near and far wings have leading-edge highlights, darker primaries and separated feather tips, and the colours are sampled from the bird's own folded wing.
    - The flight cycle went from 6 to 8 frames at about 62ms.
  - **Rendering change:** frames now carry their own colour table (`Frame.pal`) instead of the 32-colour palette. `frameImage`, the Aviary, the share card and the catch reveal were updated. `PIPELINE_VERSION` is now 4.
  - **Battle motion:**
    - Birds hover-flap above their platforms. Wingbeats speed up during attacks.
    - Attacks wind up, dash with after-images and glide back on eased curves.
    - Hits flash white, knock back and settle. Fainting is a tumble then a fly-off. Entrances swoop in.
    - Projectiles arc, and screen shake decays. There are no stepped animations left in battle movement.
- **Rarer birds pay more (v1.27, owner request).**
  - XP already scaled ×1/×1.5/×2.5/×5/×10 by rarity.
  - Feather Coins now scale too, ×1/×1.5/×2.5/×4/×6. This is a gentler curve so lens prices stay meaningful: a first Legendary record pays 120 coins.
  - The catch screen calls out the bonus: "★ RARE BIRD! Rarer birds pay more: ×2.5 XP and ×2.5 Feather Coins."
- **v1.28: shop, homes, decor, tour and rival characters (owner requests).**
  - **Battle:** the LOG button and battle history are removed. Rival speech still waits for a tap.
  - **Rival personalities:** each rival has a bio, a motive, and in-character lines for their intro, sending out a bird, their bird fainting, taunting when yours faints, announcing a Big Move, their last bird running low, and their win and loss.
    - Pip: a 10-year-old who wants his sister to take him on the dawn walk.
    - Wren: a sound recordist casting birds for her dawn-chorus album.
    - Captain Gale: a retired ferry captain defending his unbeaten coast.
    - Mara: a fashion designer hunting for a muse bird.
    - Old Hawkins: looking for a successor for his 40-year ridge count.
    - Professor Merlin: the final exam.
    - The 8 wandering birders each have a title, a bio, a motive and lines. Their challenge pop-up shows their own opening line.
    - The party screen shows the rival's bio and "Why they're here".
  - **BirdDex goals:** "Show all birds" appears after tapping a goal only when that goal has found birds.
  - **Bird Homes:**
    - High Street (`c2`) is deleted, art included. The urban day scene now uses Old town square.
    - Every home except the default pair now unlocks by level and must be bought: 40 + 25×level coins, rounded to 5 (90 coins at Lv2).
    - The Aviary strip shows prices and asks before buying. The shop has a Homes tab.
    - Migration: a player's currently chosen home is kept as owned.
  - **Epic lenses:** each has its own capsule colour (violet, indigo, teal, red, sky, lime, gold, silver, magenta), as the Rare tier did in v1.25.
  - **Decor:**
    - 50 feeders (10 designs × 5 colourways: tube, cottage, platform, globe, lantern, suet, hopper, teacup, gourd, tower).
    - 50 perches (10 structures × 5 seasonal finishes: twig stand, oak bough, blossom, pine, driftwood, bamboo, rope swing, ladder, stone pillar, garden arch).
    - All are drawn in pixel art by `src/render/decor.ts`. They're level-gated and priced 30–330 coins, and the Classic Tube is free.
    - Every feeder keeps the same tray, so feeding still works. The perch stands in the Aviary and adds landing spots birds fly to.
  - **Merlin's Shop:**
    - Tabs: Food, Lenses, Homes, Feeders, Perches. Decor is grouped by design with "x/5 owned".
    - The wallet chip opens and closes the "how to earn" notes.
    - Merlin talks in an RPG dialogue box (name plate, typewriter text, ▼), with a framed, lamp-lit portrait.
  - **Merlin's tour:** a new 19-step walkthrough of the whole app.
    - It covers the map, Latest/Likely, Feather Coins, the Snap button, Snap Power, rarity rewards, goals, the BirdDex, Aviary pets and HP, the feeder, Bird Homes, decor, Field Trials, Trial Tickets, battle controls and matchups, lenses, quests, Bond and the shop.
    - It shows a progress bar and can be skipped.
    - It runs automatically once (`tourSeen` version 2): for new players after onboarding, and once for existing players.
  - **Explore park pop-up:** the Directions button is a centred flex button, and the close ✕ has 8px of breathing room and a box.
- **v1.29: high-quality pixel art for feeders and perches (owner: "need to be high quality pixel art… sitting items don't have to all be twigs").**
  - **Pixel kit** (`src/render/pixelkit.ts`): shapes are drawn in materials, then shaded the way a pixel artist would:
    - selective outlines in a darker tone of each material (heavier bottom-right)
    - lit top-left rims and shadowed undersides, with warm hue-shifted highlights and cool shadows
    - dithered volume, rounded shading on cylinders, and contact shadows where materials meet
    - textures: wood grain, bark, stone speckle, moss and leaves, metal sheen, glass glints, seed, water
    - soft dithered halos around glowing materials
  - Output is pure RGBA, so the art is tested and previewed outside the browser (`tools/decor`).
  - **Feeders:** all 10 designs are redrawn at 32×40. The teacup is now a proper cup with a handle ring, saucer and painted band. Seed fill is cached in 5 levels, and the tray stays at the same height and width, so feeding works unchanged.
  - **Perches:** they're no longer just twigs. Ten structures at 48×52, each in five colourways:
    - Picket Fence
    - Statue Head (sleeping face; the Obsidian one has glowing eyes, the Bronze one has verdigris)
    - Ruin Stones (fluted broken column and a fallen block)
    - Glow Sticks (crystal rods)
    - Toadstool (the Glowcap one glows)
    - Lamp Post (glowing lamp and a sign arm)
    - Tree Stump (Oak, Birch, Mossy, Hollow, Autumn)
    - Bird Bath (Stone, Terracotta, Marble, Copper, Mosaic)
    - Rune Stone (glowing runes)
    - Blossom Tree (Cherry, Plum, Magnolia, Wisteria, Maple)
  - Landing spots snap onto the art (tested), so birds stand on fence tips, statue curls, crystal tips, cap tops and basin rims.
  - **Migration:** v1.28 perches (twig/oak/blossom/pine/driftwood/bamboo/swing/ladder/pillar/arch) map to the new structure in the same slot and colourway position, so owned and equipped perches carry over.
  - **Shop:** feeders and perches are shown as a grid of cards with 2× crisp previews on a little scene: 3 columns on phones, 2 on 320px.
- **v1.30: Merlin's dialogue everywhere; the Aviary's Feeder page becomes "Feeder & Shop" (owner: "the shop is way too hidden away… needs to be intuitive").**
  - **Merlin's dialogue box** (framed lamp-lit portrait, name plate, typewriter text, ▼) is now a shared component (`src/ui/MerlinSays.tsx`). It's used on the Trainer quests, the Merlin's Shop and quick log screens. On ≤380px screens the portrait shrinks and the name plate stays on one line.
  - **Feeder & Shop page** (the renamed Aviary section), in order:
    1. A feeder card: the hanging feeder's art, how full it is, days of food left, and one big action (Fill feeder, or Buy food when the pantry is empty).
    2. Pantry tiles you tap to pour that food straight in. An empty tile says "Buy" and opens the shop on Food.
    3. A Merlin's Shop panel with your coins and five shortcut tiles (Food, Feeders, Perches, Homes, Lenses). Each has a preview and an "x owned" count, and opens the shop straight on that tab (`nav.open({ name: 'shop', tab })`).
    4. "In your Aviary": the current feeder, perch and home, each with Change or Add one.
  - **Aviary header:** a "Shop" button with a bag icon sits next to the coin count, so the shop is one tap from the Aviary at all times.
- **v1.30.1 (owner):**
  - **Merlin's portrait** no longer crops his wings. The frame's inside is wider than his 96px sprite, and on ≤380px screens he's shrunk with `zoom` rather than `transform`, so he stays centred.
  - **Aviary headings** all share the section-title style: Silkscreen 12px in Neon, Courier Prime 14px semibold in Field. That covers Field Trials, Bird Homes, Pantry, Merlin's Shop, In your Aviary and the feeder name.
- **v1.31: Professor Woods replaces Professor Merlin everywhere (owner request).**
  - **Art:** the owner's three illustrations (curious, focused, delighted) share the same 3:4 canvas. They're exported at 300×400 WebP (about 31KB each) to `public/chars/woods-*.webp`. The old Merlin sprite sheet is removed.
  - **Component:** `Professor` renders her picture at a 3:4 size (`height`, width = ¾), optionally `framed`. The three expressions are preloaded so switching doesn't flicker. The bobbing animation is gone so she always sits still and aligned.
  - **Never cropped** (browser-audited on 20 placements across both themes and 390/320px: loaded, fully inside the frame, 3:4, bottom-flush). The placements are:
    - onboarding
    - the tour
    - just-in-time tips
    - the shop, Trainer quests and quick log dialogue box
    - the battle tutorial
    - the final rival on the ladder, party card, intro and speech box
  - Frames wrap her picture exactly, and her body edge sits on the frame's bottom border.
  - In rival boxes (square, or resized by CSS on small screens) the picture is pinned to the box and uses `object-fit: contain`. The picture always fits whole, whatever the box size.
  - **Frame colour:** the gold lamp-lit backdrop is replaced by a soft sky-blue gradient (`--woods-bg`) that sets off her green field jacket. It's used in every Woods frame, including the shop and Aviary.
  - **Expressions:**
    - curious: normal talk
    - delighted: purchases, quests ready to claim, onboarding, the tour's last step
    - focused: battle tips in the tour, running out of coins, and as the final rival
  - **Text:**
    - "Professor Merlin" becomes "Professor Woods", and "Merlin's Shop" becomes "Woods' Shop".
    - Her onboarding greeting is rewritten (no more falcon), and her rival bio uses "she".
    - The tour, Settings, the welcome-back toast and the Arcane lens description are updated.
    - Code identifiers (`MerlinSays`, `MerlinTip`, the `merlin` rival id) are unchanged so saves keep working.
- **v1.31.1: in onboarding, Professor Woods stands in a container with no backdrop (owner request).** Her pictures are transparent cut-outs. On every onboarding step (intro, name, region, partner, outro) she now sits in a `.woods-card`: a container with the same cream panel and double black border as the dialogue box beneath it. The sky gradient is not used there. She's still shown whole at 3:4 and bottom-aligned inside the container's padding (browser-audited in both themes). Everywhere else she keeps the sky-blue frame.
- **v1.31.2: the owner reversed v1.31.1. In onboarding Professor Woods is NOT in a container.** She stands freely on the scene as a transparent cut-out: no frame, no border, no backdrop, only a soft pixel drop shadow. She is centred above the dialogue box and still shown whole at 3:4 (browser-audited in both themes). Everywhere else she keeps the sky-blue frame.
- **v1.32: onboarding Professor Woods is twice as large, her cut-off is hidden, and she changes expression as she talks (owner request).**
  - **Size:** 336px tall on the intro, name and outro steps (was 168). The region and partner steps are 192px (was 96). Her height is capped to a share of the screen (48% / 30%) so she fits on small phones; at 320×568 she is 273px tall.
  - **No visible leg cut:** the illustration ends at her knees. A shared `WoodsStage` overlaps the dialogue box onto the bottom 17% of her picture. The box paints in front, so the edge is never seen. On region and partner she now stands centred above the dialogue (the old side-by-side row is gone).
  - **Expressions follow the dialogue:**
    - Intro, per line: delighted, curious, focused, delighted, curious.
    - Name: curious until a name is typed, then delighted.
    - Region: delighted at the player's name, then curious after 1.6s.
    - Partner: focused while choosing. Delighted once a bird is picked, and she says "<bird>! A splendid choice."
    - Outro, per line: delighted, focused (the coins explanation), delighted.
  - Each change replays a small 3-step hop. Reduced motion turns the hop off.
  - **Verified:** browser QA in both themes, at 390×844 and 320×568. Her picture loads, her head is fully on screen, and the bottom edge is covered by the dialogue box on every step checked. The expression sequence matches the lines, with no page errors.
- **v1.33: in the Aviary, the food visibly goes down as birds eat, and the feeder shows the food that's actually in it (owner request).**
  - **Contents:** the save now records food layers (`feeder.layers`, bottom to top, adding up to `level`). Pouring a bag adds a layer on top; pouring the same food again deepens that layer. Birds eat from the top down, so the food you poured last is eaten first and is what you see go down. Older saves are treated as all seed (`layersOf`).
  - **Art:** each food has its own pixel texture, drawn layer by layer in every feeder design:
    - Seed Mix: the golden seed, unchanged.
    - Berry Mash: round blueberries, 4px across, with a shine and a dusty crown.
    - Mealworm Tub: a tangle of tan mealworms with segment lines.
  - In tube, window, globe, lantern, hopper and cage feeders you see the stacked layers. In tray, teacup and gourd feeders you see the top food. The suet cage shows seed as a suet cake, or berries / mealworms packed in. Tower tiers fill from the bottom tier up. The tray crumbs take the top food's colour.
  - **Level going down:** the level is snapped to 1/80 instead of quarters, so it drops about a pixel at a time. When a meal happens, the Aviary keeps showing the old contents, and each bird's share drains away smoothly while that bird pecks at the tray (`setFeeder(after, before)` and `visit(…, { eat })`). A bird that can't get a spot at the tray has its share taken off at once (`settle`).
  - **No pretend snacks:** the ambient "snack time" visits are removed. A bird at the feeder is now always really eating, so food never stays level while a bird pecks. Idle birds still fly laps and change perches.
- **v1.34: battles explain themselves (owner: "the rules, Bond and PP aren't very clear").** The rules are unchanged; only the presentation changed.
  - **No jargon:**
    - "PP" is gone. Limited moves show **dots for uses left**, plus "n left" on wider screens and "Used up" at zero. Moves that never run out show **Always** (replacing "∞").
    - The "Limit" gauge is now the **Super meter**.
    - Status tags say POWER▲ / POWER▼ instead of PWR.
    - Messages say "has no uses left this battle. Quick moves and Guard always work."
  - **Rulebook:** "How battles work" opens 8 short numbered cards: goal, turns, moves and uses (with the real dots), the style loop (Song ▶ Display ▶ Forage ▶ Sky ▶ Song) with Strong/Weak badges, Super meter, the "!" Big Move warning, Bond, and tickets. It's on the rival list and behind a **?** button in every battle, which opens it over the battle without losing your turn.
  - **Bond:** the chip is tappable on the rival list and the party screen. It says in plain words what Bond is, the bonus now (trainer Lv → +%), the next level's bonus and the +30% cap.
  - **Fight panel:** says "⚡ You attack first" or "⚡ <bird> attacks first", and the matchup in words ("▲ Your Sky beats Song" / "▼ Song beats your Sky" / "even"). A hint appears when it matters: Guard against a charging Big Move, or which benched bird has the edge.
  - **Menu buttons:** each has a 12×12 multi-colour pixel emoji: lightning bolt (Fight), satchel (Bag), bluebird (Birds), dust cloud (Run). Bond gets a pixel heart.
  - **No spillage:** labels ellipsize instead of overflowing, and long move names wrap to two lines instead of being cut. The Strong/Weak badge moved to the top-left so it never covers the uses dots. Browser-audited at 390px and 320px in both themes: no button content outside its button, and no cut-off text.
  - **Tickets:** they only change by logging a bird (+1, max 5) or starting a rival battle (−1). Everyone starts with 3, and nothing refills them over time. To make that checkable, the save now tallies `ticketsEarned` / `ticketsUsed` from this version on, and the ticket note shows "You started with 3 · +E from logging birds · −U used in battles".
- **v1.34.1: battle layout, and tighter Field guide lettering (owner requests).**
  - **"How battles work" moved:** the floating **?** on the battle scene is gone. A full-width "? How battles work" button now sits at the very bottom of the battle menu, under Fight / Bag / Birds / Run, and opens the same rulebook. The fight-panel hint (Guard a Big Move / swap to a bird with the edge) stays in its usual place under the speed and matchup line.
  - **Moves stack on smaller screens:** at ≤480px the four moves are one full-width column, so names, uses and descriptions have room and never spill. The battle tray is capped at 62% of the screen and scrolls if it needs more, without squashing anything. The Guard ring icon is scaled to sit wholly inside its box.
  - Browser-audited at 390px and 320px in both themes: no content outside any button, no cut-off text, and the help button below every menu button.
  - **Field guide theme letter spacing:** body text gets −0.02em. Every label that adds tracking gets about 0.04em less (0.6px less for px values), in the Field guide theme only. I measured every text element on Home, BirdDex, Aviary, Trainer and Field Trials with and without the change: none got wider, and hundreds got slightly tighter.
- **v1.35: Feeder & Shop on one page, fewer taps (owner: "clunky, we need less pages, less clicks"; the selected feeder's outline was covered by its picture).**
  - **The shop lives in the Aviary.** Woods' Shop is no longer a separate sheet; it's a panel under the feeder in Aviary → Feeder & Shop (`ShopPanel`). The Feather Coin chip (anywhere), the Aviary's Shop button and the old `shop` route all jump straight there with the right tab (`openShop` / `useShopRequest`).
  - **Food on the feeder card:** each food is a row with **Pour** (pours one bag in) and **+🪶price** (buys one bag), one tap each, right under the level meter. This replaces the pantry tiles, the "Fill feeder" sheet, "Buy food" detours and the shop's Food tab. The hungry-birds alert jumps to the feeder card.
  - **Removed duplicates:** the five shop tiles, the "In your Aviary → Change" rows and "Go to my Aviary" are gone. What's in use is marked in the shop itself.
  - **Taps:** buying a feeder takes 3 taps from any tab (was 5), and buying food 2 (was 4). Pouring food takes 1 tap once you're on the page.
  - **Shop tabs:** Feeders, Perches, Homes, Lenses. Feeders and perches show one sideways row per design (5 colourways each) instead of a 50-card grid, so the page is much shorter. Each row scrolls to the item you're using.
  - **Selected item:** card pictures now sit inside their own frame, with a margin from the card's border, so the in-use outline is never covered. The in-use card gets an outer ring, a tinted background and a solid "✓ In use" label in place of a disabled button. The feeder card's picture also has its own frame.
  - Browser-audited at 390px and 320px in both themes: no overflow in food rows, cards, tabs or wallet. The in-use picture is at least 6px from its card's border. Pour, buy (correct coins deducted) and the coin-chip jump all work.
- **v1.36: Feeder & Shop redesigned from scratch (owner: "too many sub-sections, consolidate, look at other RPGs").** Patterns borrowed:
  - Neko Atsume's two-step loop: put food out, birds come.
  - Stardew's popular Better Shop Menu mod: a grid plus category filters.
  - Animal Crossing's colour variations: one item, many colours.
  - Shop detail views: a preview and one contextual action button.

  The page is now two parts and one sheet (`FeederShop` in Shop.tsx):
  1. **Feeder bar:** feeder picture, name, level meter, and one chip per food (icon ×bags). Tapping a chip pours a bag in (1 tap). With none left, the chip shows "+" and opens that food to buy. A one-line hint says how many days of food are left.
  2. **Shop grid:** five category chips that always fit the width (Food, Feeders, Perches, Homes, Lenses), and a 3-column grid of tiles.
     - Each feeder and perch **design** is one tile; its 5 colourways become swatches in the sheet. Feeders went from 50 cards to 10 tiles.
     - Each tile shows art, name and one status: ✓ In use / n/5 owned / from 🪶price / 🔒 Lv. Tiles are sorted in use → owned → for sale → locked.
  3. **Item sheet:**
     - Professor Woods (small portrait) describes the item and reacts when you buy or use it.
     - A big preview, colour swatches with their own price and owned state, and **one primary button** that matches the state: Buy & hang it · 🪶50 / Hang it / ✓ In your Aviary / Move in / Use this lens / 🔒 Unlocks at Lv N.
     - Food gets "Buy a bag" plus "Pour one in", and a perch in use gets "Take it down".
     - Your coin balance is shown under the buttons.

  Removed:
  - the separate shop panel title block and the big speech box on the page (Woods now speaks in the sheet)
  - the five food rows
  - per-design section headers and descriptions
  - the 50-card strips

  All entry points (coin chip, Aviary Shop button, hungry alert, old `shop` route) open this page on the right category. Browser-audited at 390px and 320px in both themes: no overflow in chips, tiles, swatches or buttons, and the in-use tile's art stays clear of its border. Pour (1 tap), buy in the sheet (−50 coins, feeder hung, button flips to ✓) and closing by tapping outside all work.
- **v1.37: birds earn armor as they level up, level cap 50, Aviary holds 10 and birds take turns (owner request).**
  - **Earned, not evolved:** armor counts level-ups *earned since the bird was logged* (`earnedLevelUps` = level − (5 + fieldcraft/5)), so every bird gets the whole journey even though catch levels vary. There are 8 pieces, each with a battle ability:

    | Level-up | Piece | Ability |
    |---|---|---|
    | 2 | Necklace | +1 signature skill use |
    | 3 | Helmet | −10% damage taken |
    | 5 | Chestplate | +12% HP |
    | 8 | Wing guards | +12% speed |
    | 12 | Talons | +10% power |
    | 17 | Back gear | Super fills 25% faster |
    | 23 | Sigil | start with 25% Super |
    | 30 | Aura | +6% HP and power |

  - **8 themes, chosen per species:** Fantasy, Cyberpunk, Dystopian, Mecha, Steampunk, Samurai, Celestial and Druid. Family comes first (hawks are Samurai/Mecha, corvids Dystopian/Cyberpunk, hummingbirds Cyberpunk/Celestial, owls Fantasy/Steampunk…), then battle style, with the species hash picking within the list.
    - Piece names are unique per species ("Cardinal’s Plumed Helm").
    - Ability names follow the bird's battle style (a Song bird's necklace is "Encore", a Sky bird's "Second Wind").
  - **Pixel art:** `core/pixel/armor.ts` paints onto the part-labelled pixels of every frame before packing. Armor fits every species and moves with idle, peck, hop and the 8-frame wingbeat. Clean shapes with a lit top edge and shaded bottom edge:
    - Helmet: bevelled, with a trim rim and glint above the eye, plus a theme crest:
      - plume (Fantasy), visor and antenna (Cyberpunk), goggles and filter (Dystopian), V-fin and green eyes (Mecha)
      - brass goggles (Steampunk), crescent horns and neck guard (Samurai), halo (Celestial), leaf crown (Druid)
    - Necklace: a chain under the head with a gem pendant.
    - Chestplate: one plate with a seam.
    - Wing guards: a solid shoulder pauldron.
    - Talons: sheathed claws.
    - Back gear on the outline:
      - draped cape, jet pack or thruster with flicker
      - hazard fuel tank, brass boiler with steam, war banner, orbiting star
    - Sigil: an emblem on the chest.
    - Aura: three twinkling four-point stars.
    - Sprites are cached by armor key.
  - **Colours:** once a bird has a piece, its card's new Armor panel lets you pick any of 9 dyes (Original, Gold, Silver, Obsidian, Crimson, Cobalt, Jade, Rose, Sunset), free. The panel also lists every piece with its ability and how many level-ups the locked ones need.
  - **Rivals:** their birds wear armor by level (as if caught at Lv10), in each rival's signature colour (Wren jade, Gale cobalt, Mara rose, Hawkins silver, Professor Woods gold). Wild challengers wear armor too.
  - **Where armor shows:** battle sprites on both sides, the Aviary, BirdDex, the Bird Box, the journal spread and challenge pop-ups. After a winning battle the level-up line announces a new piece ("🛡 New armor: …"), or how many level-ups until the next one. The battle rulebook has an Armor section.
  - **Level cap 50:** birds can no longer be stored above Lv50 (new sightings were allowed up to 100; existing saves are clamped). Trainer level also caps at 50 and shows "Max level!".
  - **Aviary holds 10:**
    - With more birds waiting in the Bird Box, every 3 hours the bird that's been in longest flies off to rest and the one that's rested longest flies in (`rotateAviary`, checked every minute while the Aviary is open), with a toast.
    - New catches always fly in and swap out the longest resident.
    - "To aviary" on a full Aviary swaps instead of refusing.
    - Saves with more than 10 move the extras to the Bird Box, resting.
    - Swaps animate as fly-off and fly-in instead of rebuilding the scene.
- **v1.38: more armor colours, clearer armor, and friend duels by QR code (owner request).**
  - **Colours:**
    - Metals went from 9 to 24 (adding Bronze, Copper, Platinum, Onyx, Ruby, Amber, Lemon, Lime, Forest, Teal, Sky, Navy, Violet, Bubblegum and Ivory).
    - A separate **Gems & glow** picker has 12 colours (Original, Cyan, Magenta, Ember, Sun, Mint, Violet, Ruby, Ice, Blossom, Lime, Azure). It recolours the necklace gem, visor, mecha eyes, sparkles and other glowing details.
    - Both are free, saved per bird (`armorDye`, `armorGlow`), included in the sprite cache key, and carried into battles and duels.
  - **Legibility:** at real display sizes (2× in BirdDex, 3–5× in battle) the armor used to blend into the feathers. Now:
    - Every piece gets a dark outline traced wherever it meets open sky.
    - The big plates (helmet, chestplate) get a dark seam where they meet feathers.
    - Each piece reads as a distinct shape at any size, which is standard game-sprite practice.
  - **Friend duels** (Field Trials → "⚔ Duel a friend (QR code)"):
    - **Challenge:** pick up to 3 birds. The app shows a QR code of a duel link, plus Share and Copy link.
    - **What the link holds:** the team (species, level, fieldcraft, colours, armor pieces, dyes) packed into a ~70-character checksummed code (`core/duel.ts`).
    - **Accept:** scan in the app where the browser can read QR codes (the BarcodeDetector API). Otherwise scan with the phone's own camera app, which opens BirdlyQuest straight into the duel, or paste the link. The link waits through onboarding if needed.
    - **The duel:** the friend's team is played by the computer. It never uses tickets.
    - **Rewards:** the first win against each friend each day pays 20 coins and 40 XP and levels up your birds, so duels can't be farmed. The result screen offers "⚔ Send them your team" for the return match.
  - **QR encoder:** written in-app from the QR specification (`core/qr.ts`: byte mode, error correction M, versions 1–25, Reed–Solomon, the 8 masks with penalty scoring), because the build uses `npm ci` and new packages can't be added here.
    - Verified with OpenCV's QR reader on 44 generated codes across versions 1–18: all decoded, none wrong.
    - The QR shown on screen in the browser test decodes to the exact link.
  - **End-to-end browser test:** phone A shows its QR. Phone B opens the link, sees "Gaston · Trainer Lv18" and his armored team, and starts a free duel. The battle runs with the friend's custom-coloured armor, no errors and no ticket spent.
- **v1.38.1: war-owl armor style (owner: "like the owl armors in Rise of the Guardians"; they meant *Legend of the Guardians: The Owls of Ga'Hoole*).** The style is inspired by that film's look, with no character copied: forged war armor built into the bird, a dark, operatic feel, and iconic metal battle claws over the talons. Applied to every theme, keeping each theme's colours and crests:
  - **War helm:**
    - It now covers the crown and the face down past the eye, with a face guard in front of the eye.
    - A near-black **eye slit** frames the eye, with a trim band across the brow.
    - A metal **beak guard** covers the top of the beak where it meets the face.
  - **Breastplate:** layered lames (2-pixel bands lit along their top edges, a bright gorget along the top, a lit front edge) that overlap down the breast like feathers. This replaces the single plate. Scale-mail was tried first but was too busy at small sizes.
  - **Battle claws:** greaved legs. The front foot carries a long hooked metal blade reaching forward, and the back foot a short spur. In flight the claws are held forward under the body.
  - The dark outline from v1.38 keeps every piece legible at BirdDex and battle sizes.
- **v1.38.2–1.38.3: war-owl armor style reverted (owner didn't like it, owls included).** The armor is back to the v1.38 design: theme helmets, the single chestplate, shoulder pauldrons, sheathed talons, back gear, sigil and aura. The dark outlines and the 24 metal + 12 glow colour options from v1.38 are kept.
  - (v1.38.2 accidentally reverted the automatic docs build commit instead of the armor change. v1.38.3 restores `src/core/pixel/armor.ts` to its v1.38.0 state.)
- **v1.39.0: owls redrawn from the owner's reference sprites.** One new 3/4-view owl form, used by every owl: round head (ear tufts drawn only for tufted species), spectacle facial disk, iris in the species' eye colour with a black pupil and a white catch-light, wing on the far side with speckles, tail and feet at the bottom right, and a full dark outline. The eye glint is a new `*` shading code in the sprite forms. The armor painter still anchors to the form's eye, shoulder and front points, so all 8 armor themes fit the new owls.
- **v1.40.0: owls are the owner's two reference sprites.** The Great Horned and Snowy owls are drawn pixel for pixel from the owner's art (traced from the screenshots, faces, feet and stray pixels cleaned by hand), using the same hand-drawn sprite path as the sprite-sheet birds. Each also defines a shape: tufted (`owl`) and round-headed (`owl-round`, for owls without ear tufts). Other owls use that shape in their own colours and shading, so every owl has the same look. Owls get every animation other birds have (head bob, blink, tail flick, peck, hop, 8-frame flap); the blink also closes the coloured iris. The Tawny's facial disk moved from cool grey to warm "paper" so its eyes read.
- **v1.41.0: owls face right; battle rules cut to one line each.** Every bird is drawn facing right and battle mirrors the rival, so the owls were mirrored to match (a left-facing owl looked away from the fight). The wing anchors stay put so the flight frames still spread outward. The "How battles work" rulebook and Professor Woods' first-battle walkthrough were rewritten to one short line per rule (owner: too much text).
- **v1.42.0: technique animations, purple Super meter, turn timer, plain-language rules.**
  - Each technique has its own effect, made from the owner's projectile and explosion sheets. They were scaled to the app's pixel size (the 96–128 px sheets halved), given a reduced palette and hard transparency.
    - Tailwind Strike: a blue comet that hits with a lightning burst.
    - Mirage Veil: a violet orb with a violet ring.
    - Rally Anthem: rising gold lightning on the user.
    - Second Helping: a green ring on the user.
  - Self-moves now play on the bird itself instead of firing at the rival.
  - Green explosions: Forage quick hits use a green leaf burst, Forage critical hits a green blast, and the Forage big move a green smoke cloud.
  - The Super meter is purple.
  - Turn timer: after 8 seconds of thinking, a 5-second countdown appears; at 0 the bird uses its Quick move (it never wastes a skill use). It is off during the first-battle tutorial.
  - "How battles work" explains each rule in a sentence or two, in everyday words (owner: rules still unclear).
- **v1.43.0: Attack/Defense gauges and potions; classes; timeout hands the turn over.**
  - **Gauges:** every bird in battle has two 5-pip gauges under its HP. Each ATK pip is +10% damage dealt; each DEF pip is −10% damage taken. They start empty and reset after each battle. Your bird always shows them; a rival's show only when filled.
  - **Potions:** the owner's pixel art, kept to three colours so they read at a glance: red fills Attack, blue fills Defense, green fills both. 11 bottles unlock gradually by birder level: Lv1 vials (+1), Lv6 flasks (+2), Lv10 green tonic, Lv16 bottles (+3), Lv22 forest draught, Lv30 elixirs (full), Lv40 golden elixir (both full).
    - They are bought with Feather Coins in a new Potions shop category; locked bottles show "Unlocks at Lv X".
    - They are drunk from Bag during battle only, and drinking uses your turn like a snack. A potion whose gauge is already full is greyed out.
    - Everyone gets one Attack Vial and one Defense Vial to try. Only 11 of the 27 supplied bottles are used, so the shop stays simple.
  - **Classes:** battle text says "class" instead of "style".
  - **Timer:** when the turn timer runs out, your bird loses its turn and the rival moves ("Time's up!"), as the owner asked. Before, the bird auto-used its quick move.
- **v1.43.1: battle HP cards match.** The rival's card now shows its ATK/DEF gauges too (empty until filled), and both cards stretch to the same height (owner: the opponent's HP box was shorter).
- **v1.44.0: tap a captured photo to enlarge it.** On the species card and the journal spread, your photo shows a small ⤢ corner icon; tapping it opens a full-screen viewer.
  - Pinch, double-tap or the mouse wheel zooms (up to 5×), and you drag to look around when zoomed.
  - Close with ✕, Escape, or a tap outside the photo.
  - Sketch-mode photos stay pixel-crisp.
  - The viewer sits above every app layer (the species card overlay is z-index 2000).
- **v1.44.1: the real-bird reference photo can be enlarged too** (owner: "I meant the real photo"). Tapping the iNaturalist photo on a species card opens the same full-screen zoom viewer. It loads iNaturalist's large size (falling back to medium), and the photographer credit and license stay on screen.
- **v1.45.0: armor removed** (owner's request).
  - **What went:** the armor catalogue, painter and gear modules; the armor panel and metal/glow pickers on species cards; armor drawn on sprites in every screen; armor HP/attack/speed/uses/damage-reduction/Super bonuses in battle; rival armor and signature dyes; "New armor" lines after level-ups; the Armor rule; the armor CSS.
  - **Friend duels:** codes keep their format. The three per-bird bytes that held armor, dye and glow are now written as 0 and skipped when read, so codes shared before this still work (tested).
  - **Old saves:** they may still hold `armorDye`/`armorGlow` on sightings; these are ignored.
- **v1.46.0: see the birds a BirdDex goal still needs.** Each unfinished goal card has a "See the N birds needed" button. It opens a "Still to find" list under the goals: each missing bird with its silhouette, dex number and where it lives, plus a "Seen" tag if you've spotted but not photographed it. Tapping a bird opens its card. The main bird list below still filters to that goal, as before.
- **v1.47.0: the lens step's backdrop changes every 3 discoveries.** Before, the scene behind a new bird was always the player's home habitat. Now it steps through 13 outdoor day scenes (pine forest, valley pond, old town, palm shore…) and 6 night ones after dark, moving on every 3 sightings. Golden hour and dawn keep their warm tint. The scene is picked once when the screen opens, so it never changes mid-catch.
- **v1.48.0: Bird Homes are only bought on the Aviary's Birds page.** The Shop's Homes category, its tiles and its home sheet are gone; the Shop now has Food, Potions, Feeders, Perches and Lenses. The Birds page already had the "Bird Homes" strip with buy and move-in, so nothing new was needed there. Any old link to the shop's homes tab opens the shop normally. The level-up message and Woods' tour now point to Aviary › Birds.
- **v1.49.0: the Field Guide theme uses the same fonts as every other theme** (owner's request). The theme's Courier body text and typewriter headings are gone, as are about 80 per-element font, weight, size, letter-spacing and capitalisation overrides (mostly from v1.19, v1.23 and v1.34.1). Its paper colours and ink are unchanged. The theme swatch in Settings shows the app font too.
- **v1.50.0: everything rebalanced for the Lv50 cap; 60 trainers in the app; Woods' bird facts.**
  - **Field Trials ladder:** 31 stops. The original five (Pip, Wren, Captain Gale, Mara, Old Hawkins) keep the first five spots, because progress is saved as "rivals beaten".
    - 25 new named rivals follow from Lv15 to Lv48, each with a portrait, bio, motive and battle lines (data/rivals.ts). Professor Woods moves to the finale at Lv50.
    - Prizes, fieldcraft and turn pace scale with level: up to 600 coins for Woods.
    - Saves that had beaten the old 6th stop (Woods) restart at the first new rival. A `ladder: 2` marker makes this happen only once.
  - **Wanderers:** 30 named wandering birders replace the 8 random-faced ones, each with one fixed portrait, so a name always matches its face. All 60 portraits are used exactly once (tested).
  - **Feeders:** 105, up from 50: 5 new designs (Birdhouse, Mason Jar, Log, Acorn, Pagoda) and 2 new colourways (Sunset, Frost). Designs unlock every 3 levels from Lv1 to Lv43; colourways follow one level apart, up to Lv49.
  - **Perches:** they unlock across Lv1–50.
  - **Lenses:** each lens has its own unlock level, banded by tier: Common Lv1–12, Rare Lv13–30, Epic Lv31–48.
  - **Bird Homes:** stretched from Lv2–26 to Lv2–49, in the same order.
  - **Prices:** they rise with the unlock level.
  - **Potions:** 17, up from 11, through Lv44. A potion now has separate Attack and Defense amounts, which allowed Dragon Draught (ATK full + DEF 2) and Titan Draught (the reverse). Only red, blue and green bottles were used, so the colour code holds. Existing potion ids are unchanged.
  - **Trainer page:** Woods' quest box adds a "Did you know?" bird fact from the curated species facts (favouring birds you've found), with a "Tell me another fact" button.
- **v1.50.1: Woods' bird fact changes every 12 hours; no "Tell me another" button** (owner's request). The fact is picked from the 12-hour period (UTC midnight and noon, so 7 am / 7 pm Eastern), so it stays put through reloads. Every other period it comes from birds you've found, once you have 3 or more.
- **v1.51.0: Trainer page, Woods' dialog box is the same height as her portrait.** A new opt-in `fit` mode on MerlinSays sizes the box to the portrait with a ResizeObserver (118 px, or 94 px on narrow phones). The text scrolls inside it:
  - A tap finishes the typing, then pages down; at the end a tap goes back to the top.
  - ▼ means there is more below and ▲ means you're at the end. Swiping also scrolls.
  - While typing, the newest words stay in view.
  - Other uses of the box (quick log) are unchanged.
- **v1.51.1: Bird Home buy panel scrolls into view and keeps its buttons inside.** Tapping a home for sale smooth-scrolls its panel to the middle of the screen (an instant jump with reduced motion). The panel now stacks: picture and text on top, then "Not now" / "Buy & move in" as a full-width row. Labels may wrap instead of overflowing. Checked at 320 px and 390 px.
- **v1.52: Field Trials become friendly duels, plus three fixes.**
  - **Wording:** everything players see says *duel*, not *battle*. Birds compete, not fight:
    - Moves *score* instead of *hit*; HP is now *energy*; healing is *restoring*.
    - The Fight button is **Moves** and Run is **Leave**.
    - The Attack gauge and potions are **Power** (Power Vial, Flask, Bottle); ⚔ became ✦.
    - Moves renamed: Tailwind Strike → Tailwind Rush, Razor Gale → Swift Gale, Fury Peck → Rapid Peck.
    - Rival lines softened: Brick the wrestler is a showman, not a brawler; the Heron fences without a blade; Kaede's archery lines no longer aim at birds; Silas seeks birds instead of hunting them.
    - Code names (`battle`, `fight`, `foe`, music paths) are unchanged, so saves and duel codes still work. Aviary hunger HP is untouched.
  - **Rival levels are fixed:** each rival fights at its own level, a steady climb from Pip (Lv4) to Professor Woods (Lv50, capped). They no longer scale to your team, which had made Pip show Lv11.
  - **Field Trials header:** the Tickets, Bond and "How duels work" boxes sit in one row, all the same size (checked at 340 and 390 px).
  - **Camera in Field Guide theme:** the close X, the region title, the grid icon and the "Likely" label are light on the black camera background (they were dark ink on black).
- **v1.53: Online duels and leaderboards (Supabase).**
  - **Backend:** the owner's Supabase project, in tables prefixed `bq_` (it also holds another app's tables, which are untouched). Schema: `supabase/migrations/20261129_bq_online.sql`.
    - There is no sign-up. Going online makes a 64-character random secret on the phone; the server stores only its SHA-256.
    - Every table has row level security on and no policies, and `anon` has no table rights. The app can only call the `bq_*` functions (security definer), and each write checks the secret.
    - The publishable key is in the client (public by design).
  - **Duels:** "Challenge anytime". Your posted team (up to 3 birds you pick, or your strongest 3) can be dueled by anyone, played by the computer, like a QR duel.
    - Find birders by name or 6-character friend code, from friends, or from a list near your level.
    - The challenger's app reports the result. Only the first 3 duels a day between the same two players count for stats.
    - Prizes use the existing once-a-day-per-friend rule.
    - Players you duel become friends both ways. "Recent duels" shows duels you started and duels on your team.
  - **Leaderboard:**
    - **Rank by:** level/XP, birds discovered, duel wins (online plus QR), or Field Trials cleared.
    - **Period:** all time or this week. Weekly gains are measured from each player's first sync of the week (UTC Monday). A player's very first sync sets their baseline, so lifetime totals don't count as one week's gain.
    - **Filters:** everywhere, your country or your state; everyone or friends; and "has discovered" a chosen bird.
    - **Rows** show flag, name, value and lens. Your own rank is pinned at the bottom.
  - **Names (kids may play):**
    - **Opt-in:** a "what others will see" list is shown before going online.
    - **Server-side filter:** short rude words match only as whole words, so bird names like Bushtit, Woodcock, Dickcissel, Great Tit and Peacock pass; clear profanity matches anywhere, including leetspeak and spaced letters.
    - **Report:** 3 different reporters reset a name to "Birder CODE", and its owner is asked to pick a new one.
    - **Limits:** 5 sign-ups per IP per hour; 80 duels and 10 reports a day.
  - **Leaving online** deletes the player and everything linked to it. QR duels are unchanged, under a "QR code" tab; the Field Trials page has "Duel birders" and "Leaderboard" buttons.
  - **Verified:** every database function was tested in SQL (inside transactions that roll back): auth, weekly gains, duel caps, filters, reports, name check and cleanup. The UI was tested in Playwright against a fake server in two themes at 390 and 320 px, plus `tests/online.test.ts`.
- **v1.53.1: Easier to find, and self-updating.** The Trainer card now has **🏆 Leaderboard** and **✦ Go online / Online duels** buttons; they were only on the Field Trials page before.
  - **Why it was needed:** an installed copy resumed from the background never reloads, so it could keep running an old version.
  - **The fix** (`src/app/update.ts`): each time the app comes back to the front, it asks the service worker to check for a new version (and also every 30 minutes). Once a new version has taken over, the app reloads quietly the next time it goes to the background. It never reloads mid-duel or with the camera open.
- **v1.54: Birds really eat, and really get hungry.**
  - **Old problem:** below 80 HP a bird topped itself up to 100 in one gulp, and a day away triggered free feeding back to 50. So birds looked full whenever there was any food, and the feeder dropped in invisible jumps.
  - **Grazing** (`graze` in `src/core/pets.ts`): HP drops 1 an hour. A bird below 97 eats a 3-point snack (1 food = 1 HP) at most every 45 minutes, or every 15 minutes when below 60, hungriest first, while there's food. The time since the last check is replayed in 15-minute steps, up to 30 days. A well-fed aviary eats about 1 food per bird per hour; with no food, HP falls about 24 a day (never below 10, and birds never leave). Professor Woods no longer feeds birds for free.
  - **Seeing it:** meals eaten while you're elsewhere are saved (`feeder.unseen`). When you open the Aviary, up to 9 birds fly to the feeder in turn and peck, their HP bars fill, and the feeder drops bite by bite. A line lists who ate.
  - **Feeder text:** the Shop says how long the food lasts in hours or days for your number of birds.
  - **Low-feeder tag:** the red square on "Feeder & Shop" now reads **LOW** (under 20) or **EMPTY**.
- **v1.54.1: Readable text in the Field Guide theme (and Neon).**
  - **How it was checked:** an automated contrast scan visited 40+ screens in a Playwright browser: every tab and sub-tab, shop categories, Field Trials, party pick, duel (moves, bag, end), online duels, leaderboard, settings, region picker, camera, tour, badge popup and Bird Box. For each piece of text it measured contrast against the real background, composited from the CSS, or sampled from the screen pixels around the text when it sits on a picture or gradient.
  - **Result:** 18 problems in Field Guide and 4 in Neon, now none below 4.5:1. The only exception is the lit goal star icon at 3.66:1, which passes the 3:1 rule for icons.
  - **Fixes:**
    - Potion, rarity and Power/Defense gauge colours are now theme variables (`--k-atk`/`--k-def`/`--k-both`, `--rar-rare`/`--rar-leg`/`--rar-epic`), darker in the Field Guide theme.
    - Bird-type chips are darkened for their white labels in all themes (Wader, Seabird, Songbird, City, Bird of prey, Hummingbird, Ground bird).
    - A count inside a selected filter follows the filter's text colour. Tab counters, goal cards, skill tags and the "VS" mark are readable on light paper.
- **v1.55: Harder Field Trials.**
  - **The problem:** a new bird starts at about Lv15–20 (from photo quality), but the first rivals are Lv4–14. Since v1.52 fixed rival levels, a strong move knocked out an early rival's bird in one hit (the owner beat Wren in two moves).
  - **Trial level cap** (`trialCap`, `T.capAbove = 3`): in Field Trials your birds compete at most 3 levels above the rival. They keep every move they've learned; only HP, power and speed use the capped level. The party screen says so and shows ~~Lv25~~ Lv8, the duel shows "Lv8↓", and How duels work explains it. Wanderers and friend/online duels have no cap.
  - **Longer duels** (`T.hpMult = 1.5`): every bird has 50% more energy. The first-ever duel's extra rival energy went from 2.6× to 1.6× to compensate.
  - **Simulated with a simple player** (300 duels per rival, no potions or snacks, birds 12 levels above each rival):

    | Rivals | Win rate | Your moves |
    |---|---|---|
    | Pip, Wren | ~100% | 6–10 (was 2–4) |
    | Mid ladder | 75–95% | ~15 |
    | Late | 50–60% | ~15 |
    | Professor Woods | 38% | ~15 |

    Each rival bird takes about 5 moves.
- **v1.55.1: Nothing spills out of cards, and scrolled content stays out of sight.**
  - **Status bar** (the cause of "I can see scrolled-away content"): scrolling screens started at the very top of the phone with the status bar inside their padding. With the iPhone's see-through status bar, scrolled content slid up under the time and battery. Sticky tab bars also stuck under it. Now any `.screen` not under a top bar starts below the status bar (`margin-top: var(--safe-t)`), and that strip is solid app background. Screens under a top bar lose a duplicate status-bar gap. The Dex index no longer compensates for it.
  - **Bottom bars:** the Field Trials "Start duel" bar and the Leaderboard "your rank" bar were fading gradients that showed content through them. Both are solid now.
  - **Spills:** level text on duel party cards wraps. Long bird names show in full instead of being cut. The PWR/DEF gauges wrap and shrink on narrow phones.
  - **How it was checked:** a layout scanner (Playwright) went through 40+ screens with a simulated 47px status bar and 34px home bar, at 320 and 390px, in Neon and Field Guide, with normal data and with the longest bird names, a long nickname and 7-digit numbers. On each screen it looked for text overflowing or cut from its box; text, meters or pictures outside their card; see-through sticky bars; and content visible above or below a stuck bar or under the status bar. The old build showed the status-bar bug on BirdDex, Aviary and Trainer; now there are 0 problems.
- **v1.56: The Flight Circuit, vertical slice (Phases 0–2 of the master prompt).** A league of 20 events in 5 cups; the two flagships ship now, the other 18 are announced on the hub as "in training".
  - **Shipped:** Windward Dash (Runner engine) and Skyring (Orbit engine); hub, event detail, bird picker, VS card, results, rules sheet, a three-page welcome from Professor Woods, first-run tutorial per event, save data, rewards, 7 Circuit badges, entries on the Aviary and Trainer tabs. It is code-split: about 33 KB gzipped, loaded on first open. No new dependencies, no network.
  - **Design laws kept:** birds are athletes (nobody is hurt; a bump is a tumble), one thumb, fail forward, offline, no new deps, no sixth tab, nothing in localStorage. Field Trials balance, rivals and saves are untouched; `GameState.arcade` is optional and old saves open with an empty Circuit.
  - **Stats change forgiveness, never the ceiling.** Second Winds (✦, 0–3) come from the event's stat, bird level 20+ and Bond 15%+; affinity gives one sidegrade. No stat multiplies score, so Scout the loaner sparrow can win gold.
  - **Portrait play area 360×480 instead of 360×202.** One-thumb play in portrait needs the height, and Skyring's outer orbit doesn't fit in 202 px.
  - **Windward Dash has a BOOST button.** Tap-vs-hold on the same surface fired the boost on short climbs. Everywhere else is "hold to climb".
  - **Courses are built around a safe lane.** The lane is generated first; every obstacle leaves it clear, and a section that fails the check is rerolled (tested on 75 seeds). No hazards in the first 5 seconds.
  - **Skyring judges by time, not angle**, and draws its arc from the real window, so all three orbits are equally fair. A shrinking ring shows the timing without sound. Its score ceiling is the score a flawless bot gets on the same seed.
  - **Softer combo than the spec (×2 cap, +0.1 per 5).** The spec's ×5 made one miss cost hundreds of points: the average bot scored 259. Balance harness (`scripts/arcade-balance.ts`, 5 bot profiles × 40 seeds × 3 difficulties) now passes: average p50 in 350–650 and good p90 in 750–1000 for both games.
  - **Cup level gates wait for a full cup.** A new player would otherwise have nothing open at Lv1 (the flagships sit in the Lv5 and Lv10 cups). Gates apply automatically once all four events of a cup ship.
  - **Practice coins on every run.** The spec paid 5 coins only after gold; a player stuck at silver got nothing. Now any run that earns nothing new pays 5, still capped at 30 per event per day.
  - **Hosts and rivals are Field Trials trainers** (same faces, no new portraits) and fly species the game has: no swifts, terns or peregrines exist yet, so Captain Gale flies a Ring-billed Gull and Old Hawkins a Great Horned Owl.
  - **Badges: 7, not 8.** "Sky Duellist" and "Relay Ace" wait for their events; "Golden Wings" (gold on 2 events) takes one slot so the category is earnable today.
  - **Facts checked and softened** where the spec overclaimed (hawk eyesight, murmurations "without a single collision", egg rolling).
  - **Courses grow with the trainer (user request).** Inside each difficulty, every course ramps from Lv1 to Lv50. Windward Dash gets up to 12% faster, with gaps 15% narrower, more moving hazards, steeper lines and rivals 1.5 s quicker. In Skyring, birds circle 12% faster, windows are 15% tighter and stars come 20% closer together, while drifting and double stars arrive up to 15 s sooner (Rookie gets drifting stars from Lv25). Scores are measured against that same course, so the same skill earns fewer points at Lv50 (bots at Pro: average −60, expert −55 to −120). Medal bands are enforced at Lv1; the event screen shows "Course level N".
  - **The ghost path is recorded but not drawn yet** (the spec's own scope-cut #4). A runner's distance depends on boosts, so a y-only ghost would be misleading.
- **v1.57: The whole Flight Circuit (all 20 events), one Field Trials page, and difficulty that grows with you.**
  - **All 20 events are playable.** Hedgerow (Nest & Nook, Beak & Berry, Egg Roll, Drumline), Gale (Windward Dash, Thermal Ladder, Stoop, Pigeon Post), Chorus (Skyring, Dawn Chorus, Courtship Stage, Murmuration), Moon (Night Watch, Plumage Pairs, Hawk Eye, Echo Chase), Crown (Hover Sip, Sky Joust, Aviary Relay, Champion's Gauntlet).
  - **Shared engines.** Pigeon Post is the runner engine in courier mode. Dawn Chorus and Courtship Stage share a call-and-response engine (pads vs. swipes). Aviary Relay and the Gauntlet run other events as legs (relay engine). The Gauntlet shares one pool of Resilience across its stages.
  - **Calibration.** Each course's ceiling is the score a flawless bot gets on the same seed, × a per-event factor. Bots have realistic minimum reaction times so tapping speed can't set an impossible ceiling. Sky Joust uses a fixed ceiling because one replay of a duel says little.
  - **Balance.** `scripts/arcade-balance.ts` passes for all 20 events at Lv1. Head-to-head and relay events use a wider band (average p50 300–760, good p90 700–1100), because a match against a rival swings and a relay averages several legs.
  - **Pixel art (user request).** Every object is a pixel-kit sprite (materials, top-left light, outlines, textures) drawn at 2×, the same grain as the birds. Rings, lines and arcs are drawn on the 2-px grid, with no anti-aliased vector shapes. Washed-out `glow` materials were swapped for saturated gem materials after a contact-sheet review.
  - **Hawk Eye lookalikes were checked side by side at game scale.** American vs. Carrion Crow, the two woodpeckers and the two kestrels were indistinguishable as sprites, so they were replaced by pairs with the same shape but clearly different markings.
  - **Unlock ladder (user request: "keep most mini games locked based on level").** Each event has its own unlock level (two at Lv1, then roughly one a level, up to Champion's Gauntlet at Lv30). The featured event and Rival of the Day only pick events you can play. Locked cards show "🔒 LvN".
  - **One normal course that grows with you (user request).** The Rookie/Pro/Champion picker is gone. Everyone plays the normal course, and the level ramp is stronger: by Lv50, up to +20% speed, −22% timing windows and +30% density, beyond the old Champion. A course-level bonus (up to ×1.10) keeps gold reachable. At Lv50 the same skill scores about 50–150 points lower, and expert play still golds most events.
  - **Field Trials duels grow with you too (user request).** A rival you have outgrown keeps training: one level for every three trainer levels you are above them (Pip Lv3 is Lv12 for a Lv30 trainer), and their birds' level cap rises with them. Rivals' and wanderers' birds gain up to +25% energy by Lv50. Online and QR duels are between real players and are unchanged.
  - **One Field Trials page (user request).** A Duels tab (ladder, QR and online duels, leaderboard) and a Flight Circuit tab, switched in place (`nav.replace`) so Back leaves in one step. The Aviary has a single Field Trials button; the separate Circuit card is gone.
  - **Ceremonies and badges.** Cup trophy, crown and Circuit Champion each get a full-screen ceremony with the host. The two waiting badges are added (Sky Duellist, Relay Ace), making 9 Circuit badges and 57 in total.

## v1.58: VS colours, bigger nest, hints, a full-length level ladder

- **VS screen:** the VS card uses the active theme (neon green-yellow by default) instead of blue and red. VS, the host's line and the course label sit on solid plates, so the stripe never crosses text.
- **Nest & Nook:**
  - Pieces are drawn at 3× in the nest and 4× in the tray (twigs were 32 px wide).
  - The nest is wider and slots are bigger, with a gold pulse and a "TWIG HERE" or "MOSS / FEATHER" tag. The drop radius is now 56 px.
  - The instructions now describe the real control (tap a piece). They no longer mention "tap to turn".
- **Hints:** each event's bot runs as a live coach and shows a finger at the right place and moment. See FLIGHT_CIRCUIT.md. This is generic, so every current and future event gets it for free.
- **Unlock ladder:** spread from Lv1 to Lv45 so there's always a new event within two or three levels, all the way to the level cap.
  - The cups open at Lv1, 8, 17, 26 and 36. The cup cards had stopped at Lv20, which looked like the game stopped there.
  - Players who already passed a new threshold may see some events lock again until they reach it. Their bests are kept.
- **Catch screen:** the line explaining where the colours come from is now just "A wild ROBIN appeared!". The tour line is shorter too.

## v1.59: duels you play, not just pick; Assist means Assist

- **Timed strikes:** after you pick an attack, a marker sweeps a bar over the scene and you tap on the gold.
  - Grades: Perfect ×1.4 (+10 Super), Great ×1.2, close ×1.0, late or no tap ×0.85.
  - With a Big Move coming, every action gets a **Brace!** bar instead (perfect 0.4×, great 0.65×, close 0.85×). Guard plus a Perfect brace barely tickles.
  - The bar speeds up (1.15 s → 0.8 s) and the zones narrow by Lv50, in line with "harder as you level up".
  - The rival AI doesn't time, so a skilled player gets about 20–40% more out of attacks. Rival energy already grows with trainer level (v1.57).
  - Skipped during the first-duel tutorial, the auto-move on timeout, and Leave.
- **One tap a turn:** the four moves sit on the first panel. Bag, Birds, Leave and Help are a compact row underneath; the Moves submenu is gone.
- **Gauges:**
  - PWR/DEF rows appear only once a potion fills them, labelled with the actual boost (e.g. PWR +20%). Empty pip rows raised questions and did nothing for most players.
  - The guide section is now "Potion boosts".
- **Assist:**
  - The v1.58 hint finger and Nest & Nook's gold frame on the matching tray piece are Assist-only. Assist off means a clean screen.
  - The separate Hints toggle is gone.

## v1.60: Flycatcher replaces Nest & Nook; the app survives updates

- **Flycatcher (Hedgerow Cup, Lv1)** replaces Nest & Nook, which players found confusing.
  - Bugs fly across the meadow. You tap one and your bird sallies out from its perch to snap it. You don't tap the bees.
  - Flies, beetles and moths score normally, and golden dragonflies are worth about three times as much. Catching a bug soon after it appears pays up to ×1.5.
  - A bee or a tap on empty air ends your streak. A bug that gets away just scores nothing.
  - The difficulty ramp adds bug traffic and speed, and the tap radius shrinks slightly with level. Assist widens the tap radius.
  - Balance passes at Lv1 and Lv50. The bot gets a human-like time to spot and aim at each bug (0.25 s + 1.4 × react). Without it, any decent player caught everything.
  - **Old saves:** Nest & Nook records (bests, played, seen, daily counters) are dropped on load, and the arcade-state reader ignores any id that isn't a current event.
- **Aviary crash ("tripped over a branch"):** not reproducible with 7 save types, every home, feeder and perch, or on the live site.
  - **Likely cause:** a phone still running the previous version asks for the Flight Circuit's code file after a deploy has removed it.
  - **Recovery:** the app now reloads onto the new version once (with a 30 s guard against loops). If the file is still missing, the affected screen shows "This page hit a snag" with Reload and Back.
  - **Contained crashes:** every tab and overlay screen has its own error boundary, so a crash in one screen no longer takes down the whole app.
- **Tooling note:** the local `tsc` stops at missing ambient types (node, vite/client) and checks nothing. Type changes are now verified by diffing errors against the previous commit, using a config that has the ambient types turned off.

## v1.61: leaderboard cards show every stat

- The Level / Birds / Duel wins / Trials tabs are gone.
- Every card shows all four stats side by side, with level highlighted in the accent colour.
- The board is ranked by level (XP). On the weekly board the order is XP gained this week, and each card shows it under the name.
- All time / This week and the filters are unchanged.
- No server change was needed, since every row already carried all four stats.

## v1.62: Berry Volley replaces Egg Roll; Windward Dash from Lv1; music per event

- **Berry Volley (Hedgerow, Lv3)** replaces Egg Roll, which players found confusing. It's pong over the hedge.
  - **Controls:** you drag to move your bird on its twig. The further from the middle the berry hits, the sharper the return angle.
  - **Scoring:** every return scores a little (more in long rallies). A berry the rival can't reach is a flat 140, not multiplied by the streak. A berry that gets past you ends the streak, unless a Second Wind bats it back.
  - **The rival:** it reads each shot once as it crosses the hedge. Sharp, fast shots fool it more, which is how points are won.
  - **Difficulty ramp:** the rival gets faster and more accurate, and the berry gets quicker.
  - **Balance:** passes at Lv1, 25 and 50 with a fixed 1,420 raw ceiling. Rallies are chaotic, so a flawless bot's score varies too much to calibrate against. Strong players land mostly silver with some gold.
- **Windward Dash (fly and dodge) opens at Lv1:**
  - It moved into the Hedgerow Cup, and Beak & Berry moved to Lv5.
  - To keep four events per cup and a theme for each, Skyring moved to Gale (all flying events) and Drumline to Chorus (all music events). Unlock levels: Hedgerow 1/1/3/5, Gale 8/10/12/14, Chorus 17/19/21/23.
  - Host lines were rewritten for the new hosts, and the cup blurbs were updated.
- **Music:** tracks are now per event, not per cup.
  - The owner's six round tracks rotate through events in cup order, so the four events in a cup never share one. `elven.mp3` stays reserved for the Gauntlet.
  - No new music was added. Downloads are blocked here, and the licence matters for an app sold on Etsy.
- **Old saves:** Egg Roll records are dropped on load, like Nest & Nook's.

## v1.63: Near me no longer touches the coin chip

- The Explore "Near me" button is now compact: 78×32 px, down from 107×44.
- The top chip row stops 96 px from the right edge. The trainer-name chip is the only one that shrinks, showing "…" when needed, so the streak and coin chips always fit.
- Checked at 320, 360 and 390 px wide, and in the Field Guide theme: the gap is at least 8 px, and 25 px or more on typical phones.

## v1.64: a photo of nothing doesn't score like a bird

- **Bug:** an empty photo scored 81.
  - When the subject search found nothing, the analysis fell back to a guessed patch in the centre of the frame.
  - That patch then earned near-full points for size, framing and background separation. A carpet scored 80, grass 79 and a wall 62.
- **Subject presence:** the analysis now measures the share of the frame that is far (more than max(18, 3 × median) Lab units) from every background colour.
  - Synthetic test set: all 8 empty scenes score 0% (wall, sky, grass, carpet, dim room, foliage, black, white).
  - All 7 bird scenes score at least 0.7%, including a small off-centre bird on sky, grey on grey, and a sparrow on a branch.
  - The threshold is 0.4%.
  - When the old centre search misses but something does stand out, that patch becomes the subject, so small and off-centre birds now get real size and framing scores.
- **When no subject is found:**
  - Size, framing and separation score 0, and the total is 60% of sharpness + exposure (at most 30). The lens bonus doesn't apply.
  - The catch flow says "Hmm… I can't find a bird in this photo" with **Try again** / **Use it anyway**, and the card reads "No bird seen".
  - If the player uses it anyway, the sighting is filed as self-reported instead of verified. Both count the same toward the Dex.
- **Limits:**
  - This detects whether *anything* stands out, not whether it's a bird. A lamp, a cup or a flower still counts as a subject.
  - The cue was calibrated on synthetic images only, because the environment has no real photos.
  - Telling birds from other objects needs real photo ID (see the earlier recommendation: Claude Haiku through a Supabase function).
- **Testing:** checked end to end with Chromium's fake camera. The empty carpet gave D · 22 with the warning; the bird on sky gave A · 81.

## v1.65: duels removed; rounds that end properly

- **Duels are gone, at the owner's request.** That covers:
  - the Field Trials rival ladder and battles (`Trials.tsx`), QR/link and online friend duels (`Duel.tsx`), and the Duels | Circuit tabs;
  - wandering-birder challenges, Trial Tickets on catches, and battle potions (the Shop tab and its store actions).
- **What replaced them:**
  - The Aviary button and the hub are now simply **Flight Circuit**.
  - The online account, friends and leaderboard stay, on a new "Online birders" screen (route `online`).
  - Player cards and rows show level, birds and XP; leaderboard cards show Level · Birds · XP.
- **Left in place on purpose:**
  - **Old saves:** fields (`trials`, `potions`, `pendingChallenge`) stay and are just unused. Old `#duel=` links land on the app.
  - **Server:** the Supabase tables and RPCs are untouched (no destructive change to the shared project). Sync may still send an empty duel team.
  - **Shared code:** `core/trials.ts` stays because the Circuit uses its bond and contest stats and the rival characters.
- **Round length:**
  - Measured with bots: Stoop lasted about 22 s, Flycatcher 46 s and Berry Volley 51 s.
  - Now Flycatcher and Berry Volley run 70 s (Berry Volley's fixed ceiling 1,420 → 1,990), and Stoop has 8 dives (about 53 s). Its per-dive speed and sway ramps are capped after dive 5.
  - All three pass balance at Lv1 and Lv50.
- **A proper finish:**
  - Clocked events show a big 5-4-3-2-1 countdown with beeps (`HudModel.timeLeft`).
  - Every run ends on a 1.5 s TIME! / FINISH! banner with a whistle before the results (0.7 s with reduced motion).

## v1.66: the Waterside Cup (four new events)

A sixth cup, hosted by **Marlo** (river ranger, Great Blue Heron), with three new rivals: Juno, Tavi and Odette. It sits between Gale and Chorus; its rival base score is 620.

**The events:**
- **Kingfisher Dive (Lv13):**
  - Your bird hovers back and forth over a pond. You tap to plunge straight down and lead the swimming fish: minnow, perch, trout, and rare golden fish.
  - A dotted aim line shows where a dive will go. An empty dive ends your streak.
- **Glacier Glide (Lv14):**
  - A three-lane belly-slide. You tap the left or right half to change lanes; a swipe overrides the tap.
  - **Obstacles:** you dodge cracks and snowdrifts. A bump costs 15 points and the streak, and you're stunned for 0.9 s.
  - **Fish:** they sit between rows in any lane.
  - **Fairness:** each row keeps one lane open from the previous row, so a safe line never needs a double lane change. Without this, even a flawless player was trapped.
- **Stork Stack (Lv16):**
  - Tap-to-drop stacking. Overhangs snap off, and a drop within 5 px is perfect: no trim, and every third perfect in a row widens the stick by 10.
  - A miss tumbles. Below 26 px wide, a fresh platform appears so the run never stalls.
- **Feather Pop (Lv17):**
  - A 7×9 same-colour group popper. Groups score 4n² + 6n; a lone feather ends the streak.
  - **Colours:** five, each with its own white mark for colour-blind players. The fifth colour arrives mid-run, sooner at higher levels.

**Balance:** all four pass at Lv1 and Lv50.
- Kingfisher Dive uses the default factor.
- The others' flawless bots are far beyond a person, so they get Glacier ×0.8, Stork ×0.56 and Feather ×0.7.
- The Glacier bot plans toward the nearest reachable fish, and avoids only obstacles near enough to matter.

**Ladder:** Hedgerow 1/1/3/5, Gale 7/8/10/11, Waterside 13/14/16/17, Chorus 19/20/22/23, Moon 25/27/29/31, Crown 34/37/41/45.
- Compared with v1.62, every event opens at the same level or earlier, except Drumline (17 → 19), Dawn Chorus (19 → 20) and Courtship Stage (21 → 22).

**Other changes:**
- **Music:** rotates over 23 events; the four events in any cup still never share a track.
- **Counts:** the trophy count reads x/6; Circuit Champion now means crowning all six cups; Frequent Flyer is "20 different events"; the star total is 72.
