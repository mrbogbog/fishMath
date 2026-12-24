# TODO

> **Development path:** work through Stage 1 to Stage 9 below in order, committing and tagging each stage when asked (also recorded in [CLAUDE.md](CLAUDE.md)).

Everything here was discussed or is in the original spec ([overview.md](overview.md)) and is **not built yet**. Work is grouped into **stages** that make sense to build and test together. Do them roughly in order; each stage ends with a checkpoint (something you can play or test) before the next begins. See [STYLE.md](STYLE.md) for the visual rules.

## Done so far

- Milestones 1 to 7 of the spec: fight model, questions, fish and roster, world and hook, settings, collection, sound and speech, accessibility checks.
- Arcade Pop style applied to the interface, scene, angler, fish and collection (tester vote, [STYLE.md](STYLE.md)).
- Fish size setting (default 60%), static fish spots, upright math text.
- Responsive stage: the art, the fish and the hook use the whole window; the camera follows the window's shape.
- Playtest notes batch 1: longer first-question timer, missed questions come back later, fish size up to 500%, fish cross the pond and spawn on a timer (no rounds), deeper water in portrait, no pull-back (casts cancel on a side, the bottom or after 10 s). Menu mockups are in [design/menu-proposals.html](design/menu-proposals.html).

---

## Stage 1: Housekeeping and hosting

Small, low-risk, and unblocks sharing the game with testers.

- [x] **`.gitignore`** for `.DS_Store` and the `.claude/.cc-writes` cache folder.
- [x] **Host on GitHub Pages:** `presets.json` is now `presets.js`, `.nojekyll` added, deploy workflow (`.github/workflows/pages.yml`) and a README section written. **Still to do by hand:** push to GitHub and set Settings > Pages > Source to "GitHub Actions".
- [x] **Continuous integration:** `.github/workflows/ci.yml` runs `npm test` on pushes and pull requests (the deploy workflow also runs the tests first).
- [ ] **Linter and formatter** (not added: they would bring in the project's first dependencies, so this needs a decision).
- [ ] **Decide on TypeScript and a bundler.** The code is plain JavaScript with JSDoc, so moving later is mechanical but gets harder as the codebase grows. Suggested: stay on JavaScript until Stage 6, then revisit.
- [x] **Development leftovers:** `window.__game` is now exposed only with `?debug`; the hitboxes option was already `?debug` only, and both are documented in the README.
- [x] **Pause when the tab is hidden.** Browsers stop animation frames in hidden tabs, so a fight waits; speech is now cancelled when hiding, and the first frame back does not count the time away.

**Checkpoint:** testers open a public link; CI is green.

## Stage 2: Fight pop-up and first-run experience

All of this touches the same panel and the main screen, so build it together.

- [x] **More prominent fishing pop-up:** built as the "Bottom Sheet" (tester pick): a sheet slides up with a water tube that fills as the fish is reeled in (the reel/progress animation), large upright question, big answer buttons. Sized in `cqmin` so it scales from phones to desktops; short wide windows put the answers beside the question. **Follow-ups for Stage 4:** in portrait the sheet hides the fight view, so the fight camera should shift the fish into the visible top strip; and check the sheet on real phones.
- [x] **First-run hint:** a speech bubble ("Click the water to cast your line!", then "Steer the hook to a fish") shows until the first fish bites. A button in Settings > Help shows the hints again.
- [x] **Read answer choices aloud:** "Hear it" and the automatic read-aloud now say the question and then "Is it 12, 13, or 14?".
- [x] **Streak celebrations:** a badge, chime and confetti at 3, 5, 7 and 10 right answers in a row, then every 5.
- [x] **Subtle idle and fishing animations:** the angler breathes, leans into a fight and hops after a catch; the hook sways at rest; clouds drift and reeds sway. All stop with reduced motion. (No reel animation: the fight has its own screen.)

**Checkpoint:** play a full round on desktop and confirm the question is easy to read and answer at a glance.

## Stage 3: Playtest and tuning

Do this on the Stage 2 version, because the pop-up changes how the fight feels.

- [ ] **Playtest and tune the fight.** The numbers in `src/tuning.json` come from a simulator with an assumed player. Watch real 5 to 8 year olds, then adjust grace time, drain, pull per answer and start progress. Watch for fights that drag near the break-even point (50 seconds or more) and for slow players losing large fish quickly.
- [ ] **Test on real devices and tools:** real sound output and speech voices, a screen reader, the operating system's reduced-motion setting, and a range of window sizes.
- [ ] **Confirm the remaining open questions** from the spec: final fish names and stats. (Round-end is settled: there are no rounds, fish keep arriving.)
- [ ] **Parent override of timer sensitivity** (grace time and drain) in settings, separate from Relaxed Mode.
- [ ] **Custom number ranges** instead of only the four presets.
- [ ] **Per-fish fight overrides.** The mechanism exists, but every species uses its size-class values. Make rare fish more distinct (deeper, longer to reach, different pacing).
- [ ] **Fish avoiding each other** (they overlap today). Adjust once there is playtest data.

**Checkpoint:** tuned numbers written back into `tuning.json` and the simulator, with notes on what testers did.

## Stage 4: Mobile and touch

Built and checked in emulated phone, landscape-phone and tablet windows; **still needs real devices** (see the checklist below).

- [x] **One menu button, whole window is the pond:** the header and status bar are gone. A button in the top right opens a side drawer (Play on, Collection, Settings, Sound, Hints); a caught counter floats top left and a hint pill at the bottom. All three hide during a fight. Chosen from [design/menu-proposals.html](design/menu-proposals.html) (option A).
- [x] **Touch steering:** a finger on the water casts; keep it down and drag to steer, with the hook held 70 px above the fingertip. Lifting the finger lets the hook sink. There is no pull-back gesture (removed after playtesting); a cast cancels itself on a side, the bottom or after 10 seconds.
- [x] **44 px minimum touch targets:** buttons, checkboxes and radios (24 px, in 44 px rows), selects and sliders; the pop-up's answers are about 60 px tall.
- [x] **Portrait layout:** on a tall, narrow screen the view is a closer slice of the pond (up to 720 units tall) that follows the hook sideways; the play range is a stretch a little wider than the screen so fish are always near; during a fight the camera keeps the hooked fish in the strip above the pop-up. Safe-area insets are respected, the header is compact, and the interface layer fills the screen.
- [x] **Phone and tablet layouts** for the menu, settings, collection and break screens; short landscape phones get a compact header and a side-by-side pop-up.
- [x] **Audio and speech unlock** on the first tap (`touchend`, `pointerup`, `click`), including a silent warm-up utterance for iOS.
- [x] **Performance pass (light):** fish pictures are cached, the pond art is drawn once, and the camera is the only per-frame change to the scene. A deeper pass needs a real low-end phone.
- [ ] **Real-device testing:** at least one iPhone, one Android phone and one tablet. Checklist: cast and steer with a finger; pop-up readable and answers easy to hit; fish visible above the pop-up in portrait; rotate the device mid-fight; sound plays after the first tap; read-aloud works (iOS especially); no page scrolling or pull-to-refresh; notch and home-bar areas are clear; add to home screen.
- [ ] **Follow-ups once seen on devices:** a visible ring or dot under the fingertip, haptics, a "rotate your device" nudge if needed, and an app icon and web-app manifest for "Add to Home Screen".

**Checkpoint:** a child can play a whole round on a phone and a tablet.

## Stage 5: Profiles and saving

Do this before progression, so stars and cosmetics have somewhere to live.

- [x] **Three profiles**, each saving its own settings, fish collection and practice stats (character look joins in Stage 6). Profile picker on the main menu and "Switch player" in the drawer; rename and reset per player in Settings.
- [x] **Per-profile storage** (`src/profiles.js`, `src/storage.js`, key `fishGame.v2`) with a migration that turns the old single save into Player 1. The old save is left in place.
- [x] **Parent-only areas:** Settings (with rename and reset) sit behind a grown-up question (a times table beyond a young child's reach). It is a speed bump, not security.
- [x] **Progress and stats view** in Settings: time fishing, right and wrong per operation, the questions missed most. (Fuller data comes from Stage 8.)

**Checkpoint:** three children share one device and each keeps their own collection.

## Stage 6: Character customization and progression

Build the layered character first; stars and unlocks sit on top of it.

- [x] **Layered character with customization:** five item slots (hair, hat, coat, boots with pants, fishing pole) drawn on shared anchor points (`src/angler.js`, `src/cosmetic-items.js`), skin, hair and eye colors from palettes, a Dress up screen (menu and drawer), and the look saved per player. Pants are part of the boots slot.
- [x] **Progression:** catching fish gives experience by size (small 1, medium 2, large 3; 9 experience is a star level, set in `tuning.json`); star levels unlock cosmetics. Shown on the catch banner (with a picture of each new item), a star counter and experience bar in the top left, and "NEW" flags and an experience bar in Dress up. Experience is worked out from the collection, so it cannot drift. Parents can unlock everything in Settings. Cosmetics never change gameplay, and unlocks never depend on math performance.
- [x] **Cosmetics content (first set):** 15 each of hats, hairstyles, coats, boots and rods (75 items, three free per slot), from simple to intricate and from fishing gear to silly. Gallery at `/design/cosmetics.html`.
- [ ] **More cosmetics content:** bobber styles, boat or dock designs, optional recoloring of items, more colors for skin, hair and eyes. Retune the star costs after playtesting (see `STAR_CURVE` in `cosmetic-items.js`).
- [x] **The aquarium** (replaces the Collection screen; the collection is now a tab inside it): caught fish swim in a tank, 3 slots at first and one more every three star levels (progress bar and slot dots), a counter per species, fish turn at the walls, click the tank to drop food. It is a full-screen view with the tank edit options in an "Edit tank" sheet. A fish that eats fish food grows 10% (up to 3x) and dives to the bottom for a second or two; one drop in ten is coffee, which sends a fish bouncing around the tank at 8x speed for five seconds. Sand is big chunky rocks. Tank frames (glass borders) are a fifth cosmetic category: Black Glass is the free default, then Smoked Glass, Hood and Stand and Neon Trim, and four exotic ones at high star levels (Coral Reef, Pirate Galleon, Steampunk Brass, Atlantis Gold). Code: `tank-frames.js`. Tank cosmetics unlock with stars like outfits: 10 sands, 10 bubblers with animated bubbles, 12 decorations, 12 plants (a new tank has only plain sand and an air stone). Saved per player; unlock messages include tank items and new fish slots. Code: `aquarium.js`, `tank-items.js`, `aquarium-view.js`.
- [ ] Aquarium ideas for later: more than one decoration or plant per tank, bobbing food flakes that fish nibble, fish names, a tank background or lighting choice, fish that school.

**Checkpoint:** a child earns stars, unlocks a hat, and sees it on the dock the next day.

## Stage 7: Visual polish

Pick the order after seeing the game on real screens; none of it blocks the stages above.

**v0.11 polish pass (done):** matching caught/stars lozenge and menu button; a two-arrow Switch player icon; no more menu jerk (focus no longer scrolls the page); icons on Hear it and Let it go; the number, operation and answer light up while a question is read aloud; a Voice setting (best voice on the device by default, with a Test button); the player picker shows each character with rename, grade (scholar hat) and hold-to-delete buttons, and a 2 x 2 button grid; a grade sets that player's starting math level; one bobbing-bubble style for every tutorial text; the aquarium starts empty with a tutorial for adding fish, and the feeding hint disappears once a fish has eaten.

- [ ] **Review the scene palette** (currently saturated; alternative: calmer water with matching outlines and light bands).
- [ ] **Scene lighting layer:** depth tint that darkens and cools with depth, light rays, soft bloom, vignette, caustics near the surface.
- [ ] **Fish renderer rework for richer art:** fish SVG text is rebuilt about 12 times a second per picture. Detailed fish need to be built once and animated by moving parts, or drawn on a canvas.
- [ ] **Raster fish sprites** (WebP, side view, transparent, facing right) loaded through the `sprite` field, if the chosen style needs them. Needs a consistent source (commissioned or a style-locked image tool) and a small script to trim, resize and convert.
- [ ] **Painted backgrounds and menu art** as layered WebP (2 to 4 parallax layers) with 1x and 2x sizes for phones.
- [ ] **Seabed decoration across the full width** (rocks and reeds now sit only in the original play area).

## Stage 8: Learning depth

- [ ] **Adaptive difficulty:** track accuracy and response time per fact, resurface missed facts, aim for about 80% success, and adjust pacing before changing the math range.
- [ ] **Mixed-operation mode unlocked after practicing each operation** (operations can be mixed freely today).
- [ ] **Per-child stats** feeding the Stage 5 progress view.

## Stage 9: Content and longer-term

- [ ] **More locations** (river, lake, ocean, and so on) with different fish pools, water color, time of day, weather and swim layouts. Check that no location makes catches easier.
- [ ] **A location select screen** and **unlock rules** (by total catches or collection completion, never by math performance). All locations are unlocked at first.
- [ ] **More species** and a fuller rarity system (rarity tiers in the collection book, "new fish!" moments beyond the first catch).
- [ ] **Background music and water ambience**, and **separate volume controls** for effects, music and speech.
- [ ] **Phonics and sight words game mode (longer term):** a second mode that reuses the fishing loop with reading questions in place of math (letter sounds, blending, sight words). Needs a question-source interface so the fight code does not care about the subject.
- [ ] **Localization.** All text and read-aloud are English only.
- [ ] **External art:** swap procedural fish for image assets (CC0 packs, commissioned art, or generated backgrounds) through the `sprite` field, if the procedural look is not enough.

---

## Decided against (for now)

- **"Tap a fish to send the hook to it"** option for the youngest players.
- **Bite-timing tap** (the bite stays automatic).
- **Bigger fish draw harder questions** (difficulty comes from answer time, not harder math).
