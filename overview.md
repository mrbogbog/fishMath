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

- Fish **do not respawn** after being caught. **(Decided)** About **10 fish** are in the water at the start of a round. **[TUNE]**
- A caught fish is removed from the pool. An escaped fish stays in the pool and swims off, then resumes normal swimming after a few seconds.
- *Assumption, please confirm:* the round ends when the pool is empty (or the player chooses to stop), with a goodbye/summary screen and a "new pond" button that generates a fresh set of fish.

## 4. Hook Steering

Steering is a second skill and a possible frustration point for 5-year-olds, so it must never feel like a gate. The "tap a fish to send the hook to it" option is **not** in scope for now. **(Decided)**

- Hook eases toward the cursor (smoothed, not snapped).
- Generous hook radius, with slight magnetism so nearby fish drift toward the hook.
- Misses are free: if the hook reaches the bottom it floats back up and the player recasts at no cost.
- Early pull-back: a click retrieves the hook if a cast is going badly.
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
2. **Question generator.** Pure module for all four operations with presets and distractor rules, with tests.
3. **Fish generator and roster.** Procedural fish renderer, the 6 to 8 species configs, and a debug page showing all fish.
4. **Scene and steering.** Background, hook physics, swimming fish (about 10), magnetism, automatic bite on contact.
5. **Fight UI.** Question panel, progress visuals, wrong-answer lockout, catch and escape animations, keyboard answers.
6. **Menus and persistence.** Settings screen, collection list, goodbye/round-end screen, localStorage.
7. **Polish pass.** Audio, read-aloud, assist toggle, Relaxed Mode, accessibility check.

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
