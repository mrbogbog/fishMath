# Fish School

A fishing-themed web game that helps children (age 5 and up) practice arithmetic. Cast a hook, steer it to a fish, then answer math questions to reel it in. Failure is soft, difficulty is configurable, and progress is a collection of fish, never a gameplay advantage.

The full design and per-milestone notes are in [overview.md](overview.md). Work that is not done yet is listed in [TODO.md](TODO.md).

## Quick start

You need **Node.js 22 or newer** (the code uses JSON import attributes) and a recent desktop browser (Chrome, Edge, Safari or Firefox). There is nothing to install: no dependencies and no build step.

```bash
npm run serve
```

Then open http://localhost:5173/. The page must be served over HTTP, because browsers do not load ES modules from `file://`. Use `PORT=8080 npm run serve` for another port.

### Other commands

```bash
npm test
```

Runs the unit tests (Node's built-in test runner).

```bash
npm run simulate
```

Simulates thousands of fights for different answer speeds and prints catch rates and fight lengths per fish size. Options: `--runs`, `--accuracy`, `--seed`. Use it when tuning `src/tuning.json`.

```bash
npm run questions -- --level hard --count 10
```

Prints sample questions with their answer choices. Options: `--level`, `--ops add,sub,mul,div`, `--choices`, `--count`, `--seed`.

### Useful pages and URL options

| URL | What it is |
|---|---|
| `/` | The game |
| `/?seed=123` | The same pond every time (the seed controls fish and questions) |
| `/?debug` | Adds a "Hitboxes" checkbox that draws bite and magnet areas, and exposes `window.__game` in the console (development only) |
| `/debug/fish.html` | Every fish at in-game scale, with animation, flip and grayscale toggles |
| `/design/cosmetics.html` | A gallery of every hat, hairstyle, coat, boots and rod, with the stars each one needs |
| `/design/menu-proposals.html` | Four mock menus for the corner menu button (A, the side drawer, was chosen and built), with a vote form |
| `/design/popup-proposals.html` | Eight working proposals for the fishing pop-up (look, entrance animation and progress style), phone-sized, with a vote form |
| `/design/proposals.html` | Four visual-style proposals each for the interface, the angler and the fish, with a vote form for testers |

### Hosting on GitHub Pages

The game is plain static files with no build step, so it can be published as is.

1. Push the repository to GitHub (default branch `main`).
2. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Every push to `main` now runs the tests (`.github/workflows/pages.yml`) and, if they pass, publishes the site at `https://<user>.github.io/<repo>/`. Pull requests and other pushes run the tests only (`.github/workflows/ci.yml`).

Notes: all paths are relative, so the project sub-path works. `.nojekyll` stops GitHub from processing the files. The pages in `debug/` and `design/` are published too.

## How to play

1. Press **Play**, then click (or press Space) to cast.
2. Steer the hook toward a fish with the mouse or the arrow keys. Nearby fish drift toward it. A fish is hooked automatically when the hook touches it. There is no pull-back button: a cast ends by itself, floating back up for free, when the hook reaches the bottom or a side, or after 10 seconds with no bite.
3. A question appears. Click an answer or press **1 to 4**. A correct answer pulls the fish up. After a grace period the fish slowly pulls back, so a slow answer loses ground. The first question of a fight gets a few extra seconds. A wrong answer costs a little progress and locks that button for a second, the right answer is shown for two seconds, and that question comes back after two or three others (even in the next fight) to help it stick.
4. Reach the surface to catch the fish. If it gets away, it swims off and comes back later. **Let it go** ends a fight at any time with no penalty.
5. Fish swim across the pond from one side to the other and leave. New ones arrive at random, about ten in view on average, and small fish are more common than large ones. There are no rounds. Catches go into the **Aquarium**: your caught fish can swim in your own fish tank (the Collection is a tab inside it). Every three star levels add a fish slot, stars unlock sand, bubblers, decorations and plants, and clicking the tank drops fish food: fish that eat it grow, and now and then it is a cup of coffee.

Three players share one device, each with their own settings, collection and progress. Pick one on the start screen (the pencil renames, and holding the bin button for a second and a half deletes a player), or use **Switch player** in the menu. Settings are behind a short grown-up question and also hold the player's name, a reset and a progress view.

**Dress up and stars.** Every catch earns experience by fish size (1 for a small fish, 2 for medium, 3 for large), so about 9 small catches or 3 large ones fill the bar and give a star level. The bar is next to the star counter in the top left and in the Dress up screen. Stars unlock cosmetics for the angler: hairstyles, hats, coats, boots (with pants) and fishing rods, 15 of each, from simple to wild. Three of each are free to start, and skin, hair and eye colors can always be changed. Open **Dress up** from the menu, or tap the angler; **Surprise me!** picks a random outfit from what is unlocked. Experience comes only from catching fish, never from how well the math went, and cosmetics never change how the game plays. Parents who would rather skip the unlocking can turn on **Unlock all cosmetics** in Settings. The first fight says how to answer (click, tap, or the number keys), and after the first catch a short note explains stars and Dress up (and tells parents about that setting). **How to play** in the menu walks through the whole tutorial, step by step, and can replay the hints on the pond. To add an item, append it to its list in `src/cosmetic-items.js` (see the notes at the top of that file) and look at it in `/design/cosmetics.html`.

Settings (saved per player on the device): math level, operations, number of answer buttons, Relaxed Mode (the fish never pulls back), steering help, sound and volume, read-aloud, and how often to suggest a break.

## Touch and phones

On a touch screen, put a finger on the water to cast, keep it down and drag to steer (the hook is held above your fingertip), lift to let it sink, and tap quickly to pull it back. On a phone held upright the game shows a closer slice of the pond that follows the hook, and the fishing pop-up leaves the hooked fish visible above it. Tested in emulated windows only so far; real-device notes are in `TODO.md`.

## Features

- Four math levels (add and subtract to 10, to 20, to 100 with the 2, 5 and 10 tables, and full times tables with division), mixable operations, and plausible wrong answers (off by one, wrong operation, swapped digits).
- Eight fish species in three size classes. Bigger fish give less time to answer; difficulty comes from pacing, not harder math.
- Tug-of-war reeling with soft failure, a zoom camera, and catch and escape animations.
- A bottom-sheet fishing pop-up with a water-tube progress meter, streak cheers (3, 5, 7, 10 in a row), first-time hints, and subtle idle animations (breathing angler, swaying hook, drifting clouds, swaying reeds).
- A fish collection with silhouettes for undiscovered species and "NEW" markers.
- Soft synthesized sound effects, read-aloud for pre-readers, and a gentle break reminder.
- Accessibility: fully playable by keyboard, screen reader announcements, dialog focus handling, reduced-motion support, AA text contrast, and fish that are told apart by shape and pattern rather than color.
- No accounts, no tracking, no network calls. Settings and the collection live in the browser's `localStorage`.

## Design and technical choices

**Pure logic, thin browser layer.** All game rules are plain functions with no DOM, no clocks and no hidden randomness. `src/game.js` is the only file that touches the page: it reads input, calls the logic and draws. This is why almost everything is unit tested and why the fight can be simulated headlessly.

**Immutable state.** Functions return new state objects instead of mutating. Randomness comes from an injected, seedable generator (`src/rng.js`), so a seed reproduces a whole pond and question sequence.

**Dependencies are injected.** Storage, the audio context and speech synthesis are passed in, so tests use fakes and the game degrades quietly when something is blocked or missing (no sound, no speech, no `localStorage`).

**Everything tunable lives in JSON.** Fight pacing is `src/tuning.json` (global defaults times a size-class multiplier, with optional per-fish overrides), scene and hook feel is `src/scene.json`, math ranges are `src/presets.js`, and the roster is `src/fish.json`. Rebalancing is a data change.

**Procedural art, no assets.** Fish are SVG strings generated from a small `look` config (body ratio, tail, dorsal fin, pattern, colors). The scene and sounds are generated in code too, so there is nothing to download or license, and a fish's `sprite` field is reserved for swapping in images later.

**Plain JavaScript, no build.** ES modules with JSDoc comments, no framework, no bundler and no dependencies. Moving to TypeScript and a bundler later is straightforward but not needed yet.

**Difficulty is explainable.** Size class sets how long the child has to answer and how fast the fish pulls back. The simulator measures catch rates per answer speed so the numbers can be tuned with evidence rather than feel.

### Project layout

| Path | Contents |
|---|---|
| `index.html` | The game page and its styles |
| `src/fight.js`, `fight-session.js` | The tug-of-war model, and a session joining it to questions, lockouts and feedback |
| `src/questions.js`, `presets.js` | Question and distractor generator, level definitions |
| `src/hook.js`, `swim.js`, `world.js` | Hook state machine, fish swimming, bite, catch and release |
| `src/fish-render.js`, `fish-schema.js`, `fish.json` | Procedural fish drawing, config validation, the roster |
| `src/art.js` | Arcade Pop painter: styled fish and the original angler (also used by the design page) |
| `src/howto.js` | The "How to play" guide pages |
| `src/cosmetic-items.js`, `cosmetics.js`, `angler.js`, `customize-view.js` | The cosmetics: 15 items in each of 5 slots (add yours in `cosmetic-items.js`), unlock and look logic, the layered angler, the dress-up screen |
| `src/scene-art.js`, `camera.js`, `scene.json` | Background and angler art (the angler is placed from `scene.angler`), the fight camera, scene tuning |
| `src/aquarium.js`, `tank-items.js`, `aquarium-view.js` | The fish tank: slots, swimming and food, tank cosmetics, and the Aquarium screen HTML |
| `src/settings.js`, `collection.js`, `collection-view.js`, `storage.js` | Settings, the collection, and saving to `localStorage` |
| `src/audio.js`, `speech.js`, `color.js` | Sound effects, read-aloud, and the contrast and color-blindness tools used by tests |
| `src/game.js` | Browser entry point: input, drawing, screens, game loop |
| `test/` | Unit tests for all of the above |
| `scripts/` | Dev server, fight simulator, sample question printer |
| `debug/fish.html` | Fish gallery |

## Known limits

- Mouse and keyboard only. Touch and tablet layouts are not done.
- The fight numbers are first guesses from a simulator, not yet tuned with real children.
- The game scales to the window but has no phone layout.
- Sound, speech voices, reduced motion and screen readers were checked through code and tests, not on a range of real devices.

## Full screen and phones

The menu and the in-game menu have a **Full screen** button wherever the browser allows it (Android, desktop, iPad). iPhone Safari has no full-screen API for web pages, so there: tap Share, then **Add to Home Screen**, and open Fish School from the new icon. It then runs full screen with no browser bars (`manifest.webmanifest` and the `apple-mobile-web-app-capable` tags).
