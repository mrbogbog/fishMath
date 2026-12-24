# Fishing Math Game: Spec

*Status: design complete enough to start a v1 build. Values marked **[TUNE]** are first-pass guesses meant to be adjusted by playtesting. Section 14 lists the remaining open questions.*

## 0. How to use this document

This is both a design record and a build spec. When continuing with Claude:

- Treat sections marked **Decided** as fixed unless the user reopens them.
- Treat **[TUNE]** values as starting points, and keep them in config, never hardcoded.
- Do not add features listed under **Deferred** (section 12) without asking.
- Suggested prompt: *"Here is the spec for a fishing math game. Build [milestone from section 13]."*

## 1. Vision

A fishing-themed web game that helps children (5+) practice basic math. The player casts a hook, steers it to a fish, then answers math questions to reel the fish in. Failure is soft, difficulty is configurable, and progression is purely cosmetic and collection-based.

**Design pillars (Decided)**

- Math is the core activity, using real numbers (no icons or object-counting for now).
- Tension without stress: a tug-of-war, not a hard countdown.
- Generous timing, soft failure, no shaming.
- Progression never affects gameplay.
- Everything is tunable through config files.

## 2. Platform and Scope (v1, Decided)

- Mouse-driven web game, as a proof of concept. Tablet/touch is a later target.
- 2D side-view scene: character and boat/dock at the top, water below with fish.
- Answers by click, plus keyboard (1/2/3/4).
- Single anonymous player. No accounts, no profiles, no stat tracking.
- All locations unlocked. No unlock system.
- Art is procedurally generated in code (section 8). No external image assets in v1.

**Suggested tech (not yet confirmed):** TypeScript, Vite, HTML Canvas or SVG rendering, no game engine. Settings and collection saved to `localStorage`. Vitest for the pure logic (fight model, question generator).

## 3. Core Loop

1. **Cast.** The hook sinks slowly toward the bottom.
2. **Steer.** The player guides the hook with the mouse toward a chosen fish.
3. **Bite (automatic).** When the hook touches a fish, the fish is hooked immediately. No timed tap. **(Decided)**
4. **Reel-in fight.** Math questions appear. Correct answers pull the fish up and a slow drain lets it pull back.
5. **Catch or escape.** A catch gets a celebration and is recorded in the collection. An escape gets a gentle "it'll be back!" and the player returns to casting.

### Round structure

- **Updated after playtesting:** there are no rounds. Fish swim from one side of the pond to the other and leave; new fish arrive at random times (smaller fish more often), keeping about **10** in view on average. **[TUNE]**
- A caught fish is removed from the pool. An escaped fish stays in the pool and swims off, then resumes normal swimming after a few seconds.
- *Assumption, please confirm:* the round ends when the pool is empty (or the player chooses to stop), with a goodbye/summary screen and a "new pond" button that generates a fresh set of fish.

## 4. Hook Steering

Steering is a second skill and a possible frustration point for 5-year-olds, so it must never feel like a gate. The "tap a fish to send the hook to it" option is **not** in scope for now. **(Decided)**

- Hook eases toward the cursor (smoothed, not snapped).
- Generous hook radius, with slight magnetism so nearby fish drift toward the hook.
- Misses are free: if the hook reaches the bottom it floats back up and the player recasts at no cost.
- No pull-back (removed after playtesting; awkward on touch). A cast cancels itself when the hook reaches the bottom or a side, or after 10 seconds with no bite.
- Fish move gently (lazy drifts, sine waves). Faster, more erratic movement is reserved for rare species.
- Parent-settings **assist** toggle: larger hook radius, and fish that swim toward the hook.

## 5. Reel-In Fight (Tug-of-War)

### Rules

- The fight has a single value, **progress**, from 0 (fish at its depth) to 1 (fish at the surface, caught).
- A fish starts a fight at progress `startProgress`.
- Correct answer: progress increases by `pullPerCorrect`.
- Drain: after the grace window expires, progress decreases continuously at `drainPerSecond` until the question is answered. The timer resets with each new question.
- Wrong answer: progress decreases by `wrongPenalty`, and that answer button is disabled for `lockoutSeconds`. The correct answer is briefly shown so the player learns.
- Progress reaching 1 is a catch. Progress reaching 0 is an escape. No game-over, no lost progress.
- Visual: the fish's distance to the surface, supplemented by a small bar. The fight stays in the same scene (zoom/pan toward the fish and line).
- Target fight length: about 20 to 40 seconds.
- **Relaxed Mode:** `drainPerSecond` is 0. Progress only moves on correct answers.

### Difficulty comes from answer time, not math

For now, larger fish do **not** get harder questions. **(Decided)** Difficulty is tuned only through how much time the player has to answer, using these pacing values: grace window, drain, and pull per answer. Math difficulty is controlled by the player's chosen settings (section 7).

### First-pass numbers **[TUNE]**

Global defaults (stored in `tuning.json`):

| Value | Default |
|---|---|
| `startProgress` | 0.15 |
| `pullPerCorrect` | 0.25 |
| `drainPerSecond` | 0.03 |
| `wrongPenalty` | 0.05 |
| `lockoutSeconds` | 1.0 |

Size-class multipliers applied to the defaults (fish may also override individual values). The live values are in `src/tuning.json`:

| Size class | pull multiplier | drain multiplier | grace (seconds) |
|---|---|---|---|
| Small | 1.0 | 1.0 | 6 |
| Medium | 0.85 | 1.1 | 5 |
| Large | 0.7 | 1.25 | 4 |

**Simulator results (milestone 1, `npm run simulate`)**, for a player with 90% accuracy, 2000 fights per cell:

| Mean answer time | Small | Medium | Large |
|---|---|---|---|
| 3s | 100% caught, 13s | 99%, 14s | 99%, 17s |
| 5s | 98%, 21s | 95%, 26s | 92%, 38s |
| 8s | 87%, 41s | 62%, 51s | 9%, 57s |
| 10s | 51%, 47s | 19%, 58s | 0%, 15s |

What this shows:

- Players answering in about 5s catch nearly everything, in or near the 20 to 40 second target.
- At about 8s, small fish are usually caught, medium fish are a coin flip, and large fish are rare catches. This is the intended difficulty curve, driven only by answer time.
- Fights get long (50s or more) near the break-even point, where drain and pull roughly cancel. This is inherent to a linear drain and is the main thing to watch in real playtests.
- Failures are fast cliffs for slow players (a large fish against a 10s answerer escapes in about 15s). Consider whether that feels gentle enough, or whether a floor on drain (for example, drain never takes progress below a small minimum) is worth adding.
- Relaxed Mode catches everything, with fights of 13 to 76 seconds depending on answer speed.

**Implementation rule:** the fight is a **pure function** of `(config, state, input, dt)` with no rendering or DOM access, so it can be unit tested and simulated headlessly.

## 6. Fish and Config

The size class sets difficulty pacing. Rarity and depth set reward and risk (rare fish are deeper and take longer to reach). Fish stats affect pacing only, never the math content.

### Fish config

```json
{
  "id": "bluegill",
  "name": "Bluegill",
  "rarity": "common",
  "sizeClass": "small",
  "size": 1.0,
  "locations": ["pond", "river"],
  "depthRange": [0.2, 0.5],
  "swim": { "speed": 40, "pattern": "drift" },
  "fight": {},
  "look": {
    "bodyRatio": 1.6,
    "tail": "forked",
    "pattern": "stripes",
    "colors": { "body": "#4a90a4", "accent": "#f2c14e", "belly": "#e8f1f2" }
  },
  "sprite": null
}
```

- `fight` holds optional per-fish overrides. Empty means "use the size class values".
- `look` drives the procedural generator (section 8). `sprite` is optional and reserved for swapping in image assets later.
- `swim.pattern`: `drift` | `sine` | `dart` (rare species).
- A global `tuning.json` holds defaults and size-class multipliers, so rebalancing is one change rather than dozens.

### v1 roster

6 to 8 species across the 3 size classes, with 2 to 3 per class and at least one rare. Names and stats are to be drafted in the first build milestone.

## 7. Math Content

**Operations:** addition, subtraction, multiplication, division. Operation and number range are independent settings.

**Presets**

| Level | Scope |
|---|---|
| Beginner (age 5) | Add/subtract within 10 |
| Easy (6) | Add/subtract within 20 |
| Medium (7) | Add/subtract within 100, then multiplication by 2, 5, 10 |
| Hard (8+) | Times tables up to 10 to 12; division as the inverse of multiplication (no remainders) |

**Question generator requirements**

- Subtraction never goes negative. Division is always exact.
- Avoid immediate repeats of the same question.
- **Answer choices:** 3 for the youngest players, 4 for older. Exactly one is correct. Choices are unique and non-negative.
- **Distractors** are deliberate: off by one, wrong-operation answers (3+4 offering 12), swapped digits.
- Fixed button positions and large hit areas.
- Brief feedback on wrong answers (show the correct answer).
- Optional read-aloud of the question, with tap-to-repeat, for pre-readers (uses browser speech synthesis).
- The generator is a pure function of `(settings, rng)` so it can be seeded and tested.

**Settings screen (v1):** operation(s), preset or custom range, number of choices, Relaxed Mode, assist toggle, sound on/off.

## 8. Procedural Art (Decided: no external assets in v1)

All visuals are drawn in code. This keeps the game free, makes fish scale cleanly with `size`, lets us enforce a colorblind-safe palette in one place, and avoids style drift.

**Fish generator**

- Inputs: the fish's `look` config plus `size`. Output: a drawable (SVG or canvas path).
- Parts: body ellipse (width-to-height from `bodyRatio`), tail (`forked` | `round` | `pointed`), dorsal and pectoral fins, eye, optional pattern (`stripes` | `spots` | `none`), belly lighter color.
- Rule: species must be distinguishable by **shape or pattern**, not by color alone.
- Animation: a gentle tail wag and body sway, driven by time.
- Deterministic: the same config always draws the same fish.

**Backgrounds and scene**

- Layered gradients for sky and water, simple wave shapes, a few silhouettes (rocks, reeds, a dock), and parallax drift. Bubbles and light rays are cheap extras.
- Location look is a config of palette, ambience, and silhouettes (v1 ships one location).

**Later swap path:** if a fish has a non-null `sprite`, draw the image; otherwise fall back to the procedural generator. Options then are CC0 packs (e.g. Kenney), AI-generated backgrounds and collection illustrations, or a commissioned set.

## 9. Locations

- v1 has **one** location. All future locations are unlocked from the start. **(Decided)**
- Locations differ by fish pool, visuals and ambience (time of day, weather, music, water color), and swim patterns and depth layouts.
- Locations are not tied to operations, and no location may make catches easier.
- Unlock rules are deferred.

## 10. Meta-Progression (Cosmetic Only)

Nothing may change hook radius, drain rate, or any mechanic.

- v1: a **collection list** recording each species caught, with count and a "new fish!" moment on first catch.
- Later: outfits and hats, rod/reel skins, bobbers, boat or dock designs, aquarium decorations, a full collection book with rarity tiers.

## 11. Session and Wellbeing

- Natural stopping points every 5 to 10 minutes with a gentle goodbye screen.
- Soft sounds and encouraging animations on wrong answers. Celebrate streaks without punishing breaks.
- Large click targets, colorblind-safe palette, adjustable audio, and never encode meaning in color alone.
- No ads or monetization.
- No data collection. Only settings and the collection list are stored, locally in the browser.

## 12. Deferred (do not build in v1)

- "Tap a fish to send the hook" option
- Timed bite tap
- Harder questions for bigger fish
- Adaptive difficulty and per-fact tracking
- User profiles and stat tracking
- Location unlocks, additional locations
- Cosmetics, the full aquarium
- Tablet/touch support
- External image assets

## 13. Build Milestones

1. **Fight simulator. DONE.** `src/fight.js` (pure model), `src/tuning.json`, `src/rng.js`, 15 unit tests in `test/`, and `scripts/simulate.js`. Run with `npm test` and `npm run simulate`. Plain JavaScript (ES modules, JSDoc types, zero dependencies, Node's built-in test runner), because it needed no install. Moving to TypeScript and Vite is a straightforward change when the UI work starts (see section 2).
2. **Question generator. DONE.** `src/questions.js` and `src/presets.js`, with 15 tests in `test/questions.test.js` and a sample printer (`npm run questions`, see `--level`, `--ops`, `--choices`, `--count`, `--seed`). Notes:
   - `createGenerator({ level, operations, choices }, rng).next()` returns `{ text, spokenText, answer, choices, correctIndex, ... }`. Choices are sorted ascending so button positions are predictable.
   - Levels: beginner, easy, medium, hard (section 7). Operation and level are independent, so every level defines a range for all four operations.
   - Beginner and easy multiplication/division use factors of 2 or more (no trivial `x 1`). Hard still allows 1.
   - Distractors: off-by-one, wrong-operation answers, neighboring table facts (multiplication), swapped digits and off-by-ten (two-digit answers). Candidates are capped at `max(2 x answer, answer + 10)` so they stay believable.
   - Never produces the same question twice in a row (`3 + 4` and `4 + 3` count as the same).
   - Not yet built: the "mixed mode unlocked after practicing each operation" idea and adaptive resurfacing of missed facts (both deferred).
3. **Fish generator and roster. DONE.** 12 more tests in `test/fish.test.js` (42 in total). Run `npm run serve` and open http://localhost:5173/debug/fish.html (ES modules need a server; they don't load from `file://`). Notes:
   - `src/fish-render.js`: `fishSvg(fish, { time, flip, pxPerUnit })` returns an SVG string (pure, so it runs in Node tests too); `fishSize(fish)` gives pixel dimensions. The fish faces right, and `flip` makes it face left. `time` drives the tail wag and fin flutter.
   - `src/fish-schema.js`: allowed values, `LOOK_DEFAULTS`, and `validateFish()`. Any `look` field may be omitted.
   - `src/fish.json`: 8 species. Small: Minnow, Bluegill. Medium: Perch, Trout, Catfish. Large: Bass, Pike, Golden Koi. Rarity: 3 common, 3 uncommon, 2 rare (Pike and Golden Koi). All are in the `pond` location. Visual `size` runs 0.7 to 1.0 (small), 1.25 to 1.5 (medium) and 1.85 to 2.1 (large). The `fight` overrides are all empty, so every fish uses its size class values.
   - Tests enforce that the roster stays valid: 6 to 8 species, 2 to 3 per size class, at least one rare, sizes never overlap between classes, and no two species share the same combination of tail, dorsal fin, pattern, whiskers and gill spot (so they differ by shape or pattern, not only color).
   - The debug page has toggles for animation, facing left, and grayscale (a quick check that species are distinguishable without color). The lineup shows all fish at in-game scale.
   - `.claude/launch.json` defines the `fish-dev` preview server (the same `npm run serve` server; `/` opens the game and `/debug/fish.html` is the fish page).
   - Known visual limits: the Pike's dorsal and anal fins look like detached triangles, and swimming motion is only a tail wag (body motion is the scene's job in milestone 4). Colors are my own picks inspired by the Okabe-Ito colorblind-safe palette, not verified with a simulator.
4. **Scene and steering. DONE.** Run `npm run serve` and open http://localhost:5173/ (add `?seed=123` to reproduce a pond). 72 tests in total (30 new). Playable: click to cast, steer the hook with the mouse, a fish is hooked automatically on contact. Since the fight UI does not exist yet, a hooked fish shows two stand-in buttons: **Release it** and **Catch it (debug)**. Notes:
   - `src/hook.js`: hook state machine (`idle`, `sinking`, `rising`, `hooked`). The hook eases toward the pointer with capped speeds (sink 140 px/s, rise 180, sideways 260, all in `scene.json`). With no pointer it sinks straight down. Touching the bottom, or clicking while sinking (early pull-back), sends it back home at no cost.
   - `src/swim.js`: `drift`, `sine` and `dart` swimming, turning at the edges, staying inside each species' depth range. Magnetism: fish within 120 px of a sinking hook drift toward it and turn to face it (deliberately weak, 35 px/s at most).
   - `src/world.js`: `createWorld`, `stepWorld`, `releaseFish`, `catchFish`, `isRoundOver`. Pure apart from the injected rng. The pond starts with 10 fish picked by rarity weight (5/3/1) with per-species caps (3 common, 2 uncommon, 1 rare). **No respawn.** A released fish ignores the hook for 3 seconds and bursts away for 1.2.
   - The round-end assumption from section 3 is implemented: when the pond is empty, an overlay shows "The pond is empty!" with a "New pond" button.
   - Bite = the hook (14 px radius) overlapping the fish's body ellipse. The **Assist** checkbox multiplies the bite radius by 1.8, the magnet radius by 1.6 and the magnet pull by 2.
   - `src/scene-art.js` draws the sky, hills, water, light rays, seabed, waves, dock and angler procedurally. `src/game.js` is the only DOM-aware file besides `index.html`. The **Show hitboxes** checkbox draws the bite ellipses and the magnet radius for tuning.
   - All the numbers are in `src/scene.json` (hook speeds, bite and magnet radii, fish count, rarity weights and caps).
   - Not done in this milestone (by design): the math fight, wrong-answer handling, and sound. Touch input works through pointer events but has not been tuned.
   - Known rough edges: fish can overlap each other (no collision between fish), the pond is a fixed 1000 x 600 scene scaled to the window, and there is no pause when the tab is hidden (the simulation clamps each frame to 50 ms, so it just slows down).
5. **Fight UI. DONE.** The game is now fully playable end to end (`npm run serve`, open http://localhost:5173/). 98 tests in total (26 new). Notes:
   - `src/fight-session.js` (pure) joins the fight model, the question generator, per-button lockouts and feedback timers: `createSession`, `stepSession`, `chooseAnswer`, `isLocked`, `isDraining`, `isSessionDone`. `src/camera.js` (pure) computes the fight zoom. `src/game.js` only wires these to the page.
   - **Flow:** hooking a fish starts a fight. Each answer is a click or the 1 to 4 keys. Correct: progress jumps and a new question appears. Wrong: small penalty, that one button is locked out for `lockoutSeconds` (greyed, struck through, shakes), and the correct answer gets a star for 1.5 seconds with "Not quite: 7 + 5 = 12" so the child learns it. The same question stays up. Pressing a locked button does nothing.
   - **Progress is physical:** the fish and hook rise as progress grows (continuous at the bite, no jump), drift toward the angler, and sink back toward the seabed when losing. A meter in the panel shows the same value and switches to a striped pattern with "The fish is pulling back..." while draining (a pattern as well as a color). The camera eases in to 1.3x on the fish and line, and back out after the fight.
   - **Catch:** the fish leaps out of the water, confetti bursts, and a banner reads "You caught a Bluegill!" with "New fish!" for a first catch or a running count. **Escape:** "It got away! Don't worry, it'll be back!", the fish dives, then swims off and ignores the hook for 3 seconds. A "Let it go" button in the panel always lets the child give up with no penalty.
   - **Temporary header controls** (the proper settings screen is milestone 6): math level, the four operations, Relaxed Mode, Assist, Hitboxes. Level and operations are read when a fish is hooked.
   - New config: `ui` (hint, flash and result durations) in `tuning.json`, and `fight` (zoom, camera lift and speed, how far fish are drawn toward the angler) in `scene.json`.
   - Browser check: a scripted fight at beginner and medium levels, by mouse and by keyboard, ended with the catch recorded, the fish gone from the pond, the camera back at full view and the hook idle.
   - Not yet done: sounds, read-aloud, and the "pull-back" feel is only visual. Only a short "Nice!" style message rewards a correct answer (no streak counting). The question panel sits over the sky area, so on very small windows the buttons get small (container units scale with the window, but there is no mobile layout).
   - **Pane note:** the Browser pane only delivers about 2 to 3 frames per second while it is not focused, and the game clamps each frame to 50 ms, so it plays in slow motion there. In a focused browser tab it runs at normal speed.
6. **Menus and persistence. DONE.** 121 tests in total (23 new). Notes:
   - **Screens:** a main menu (Play, Collection, Settings; the pond swims on behind it), a settings screen, a collection screen, a gentle break reminder, and a richer round-end screen ("The pond is empty!" with what was caught this round, plus "New pond" and "Collection"). Header buttons (Menu, Collection, Settings) are always available. Opening a screen pauses the game, including a fight in progress. Esc closes settings and the collection.
   - **Settings** (`src/settings.js`): math level (with a description for each), operations (at least one is always kept), answer buttons (automatic, always 3, always 4), Relaxed Mode, steering help (assist), and the break reminder time (never, 5, 10, 15 or 20 minutes of play). Changes save immediately and apply to the next fish. "Reset collection..." asks for confirmation and keeps the settings. Anything invalid in saved settings is repaired field by field.
   - **Collection** (`src/collection.js`, `src/collection-view.js`): counts per species, with silhouettes and "???" for undiscovered fish (the name is not even in the page's accessible labels), a "NEW" badge and a header badge until the collection is viewed, and "You have found 3 of 8 kinds of fish". The catch banner says "New fish!" for a first catch, or the running total. A catch is saved the moment the fish is won, before the celebration, so closing the tab cannot lose it.
   - **Storage** (`src/storage.js`): one `localStorage` entry (`fishGame.v1`) holding settings and the collection, versioned. Corrupt, hostile or other-version data falls back to defaults; blocked or full storage is silent (the game still works, it just forgets). Nothing leaves the device.
   - **Break reminder:** counts only active play (not menus or paused time), never interrupts a fight or a cast, and offers "Keep fishing" or "All done for now" (back to the menu). This covers the session-length point in section 11.
   - **Fixed along the way:** the catch banner and confetti were re-triggering every frame during the result animation, because the session object is replaced each frame. Each fight now has a stable id.
   - The temporary header controls from milestone 5 are gone. The hitbox overlay is now behind `?debug` in the URL.
   - Not done: a custom number range (only the four presets exist), a sound toggle (arrives with audio in milestone 7), and multiple child profiles (deferred, section 12).
7. **Polish pass. DONE.** 145 tests in total (24 new). Notes:
   - **Sound** (`src/audio.js`): nine soft sound effects (click, cast, bite, correct, wrong, catch, new fish, escape, break chime), synthesized with the Web Audio API, so there are no audio files to download or license. Rules enforced by tests: only sine and triangle waves, notes between about 200 and 2500 Hz, a per-note gain cap, filtered noise only, every sound under 1.2 seconds, and a wrong answer is a soft falling "bloop" that is quieter than the correct-answer chime. Settings: sound on/off and a volume slider (0 to 100%, with a perceptual curve). Audio only starts after the first click or key press (a browser rule) and never throws where audio is missing. There is no background music or ambience yet.
   - **Read-aloud** (`src/speech.js`): a "Hear it" button in the fight panel repeats the question ("What is 7 plus 5?") using the browser's built-in speech at a slow rate. A setting reads every question automatically. Hidden or disabled where the browser has no speech.
   - **Keyboard play:** arrow keys steer a virtual pointer, Space (or Enter) casts and pulls back, and 1 to 4 answer. The mouse takes over again when it moves. The whole game, including the menus, can now be played without a mouse.
   - **Assist and Relaxed Mode** were built earlier (milestones 4 to 6) and are in the settings screen.
   - **Accessibility audit:**
     - *Contrast:* `src/color.js` computes WCAG contrast and simulates protanopia, deuteranopia and tritanopia. Every interface text color pair is checked against AA (4.5:1), and a test fails if `index.html` drifts from the checked colors. The audit found and fixed the primary button (white on `#2f8fb8` was 3.7:1, now `#1f6f96`), the hint star and the unknown-fish card text.
     - *Color-blind fish:* every fish pattern must keep at least 1.4:1 luminance contrast against its body for all three kinds of color blindness. The audit found the Trout's orange spots nearly invisible to deuteranopes (1.26:1); they are now dark brown, with the tail kept orange. Species were already distinguishable by shape and pattern, not color (milestone 3).
     - *Screen readers and focus:* a polite live region announces fight feedback and results ("Great!", "Not quite: 3 + 4 = 7", "You caught a Perch!"). Screens are real dialogs; while one is open the rest of the page is inert, focus moves into it and returns to where it was afterwards. Visible yellow focus outlines.
     - *Motion:* with "reduce motion" set in the operating system, the wave animation, confetti, shake, banner pop, meter animation, camera zoom and the catch leap are all turned off.
     - *Meaning without color:* wrong answers are struck through and the right one gets a star, pulling back is a striped meter with words, and results have text banners.
   - **Not verified:** reduced-motion behavior could not be switched on inside the preview pane (the CSS rule and the media query support were confirmed, not the effect). Real speech voices and real sound output were not heard, only that the right calls are made. No testing on touch devices or phones, and no real screen reader.
   - **Left for later** (all in section 12 or noted above): touch support, adaptive difficulty, additional locations and cosmetics, background music, a custom number range, and profiles.

## 14. Remaining Open Questions

- Confirm the round-end behavior in section 3 (round ends when the pool is empty, then a "new pond").
- Confirm the tech stack in section 2.
- Final fish names, stats, and look configs for the v1 roster.
- How should an escaped fish behave: stay near the hook area, or swim away for a few seconds?
- Whether the character should have simple idle and reel animations in v1, or be a static image.

## 15. Decision Log

| Question | Decision |
|---|---|
| Simpler "tap a fish" steering option | No, not for now |
| Exact fight numbers | First-pass suggestions in section 5, to be tuned |
| Fish respawn / count on screen | No respawn; about 10 on screen to start |
| Bite timing | Automatic on hook contact |
| Bigger fish get harder questions | Not now; difficulty tuned by answer time |
| Per-child data | None; single account, no tracking |
| Location unlock thresholds | All unlocked for now |
| Image assets | Procedural fish and backgrounds generated in code |
| Aquarium | Replaces the collection screen (the collection is a tab). Caught fish swim in a per-player tank: 3 slots plus one per 3 star levels (max 30), counts per species, turn at walls, click to feed (a meal grows a fish 10% and sends it to the bottom for 1 to 2 seconds; 1 drop in 10 is coffee: 800% speed for 5 seconds, bouncing off all walls). Full-screen, with editing in a sheet. Tank cosmetics (sand, bubbler, decorations, plants) use the same star curve as outfits. |
| Cosmetics and stars | Catches give experience by fish size (small 1, medium 2, large 3; 9 experience = 1 star level), never from math accuracy. Star levels unlock 75 angler items: 5 slots (hair, hat, coat, boots with pants, pole) x 15, three free each. Item colors are fixed; only skin, hair and eyes are recolorable. Experience and stars are derived from the collection. A parent setting unlocks everything. |
