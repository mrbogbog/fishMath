# TODO

Everything below was discussed or is in the original spec ([overview.md](overview.md)) and has **not** been built yet. Items are grouped by theme, with a rough priority within each group (top is first).

## Before showing it to children

- [ ] **Playtest and tune the fight.** The numbers in `src/tuning.json` come from a simulator with an assumed player. Watch real 5 to 8 year olds, then adjust grace time, drain, pull per answer and start progress. Watch especially for fights that drag near the break-even point (50 seconds or more) and for slow players losing large fish quickly.
- [ ] **Test on real devices and tools.** Real sound output and speech voices, a screen reader, the operating system's reduced-motion setting, and a range of window sizes. These were verified by code and tests only.
- [ ] **Confirm the remaining open questions** from the spec: round-end behavior (currently: the round ends when the pond is empty, then "New pond"), whether the character needs idle and reel animations (currently a static drawing), and final fish names and stats.
- [ ] **Pause when the tab is hidden.** The game caps each frame at 50 ms, so it slows down rather than jumping, but a fight can still run while the tab is in the background.

## Platform

- [ ] **Touch and tablet support** (the stated next target after the mouse proof of concept): touch steering, larger hit areas, a phone and tablet layout for the question panel.
- [ ] **TypeScript and a bundler.** The stack was never confirmed. The code is plain JavaScript with JSDoc, so moving to TypeScript and Vite is a mechanical change, worth doing before the codebase grows.
- [ ] **Continuous integration and linting.** There is no CI, no linter and no formatter yet.

## Gameplay

- [ ] **"Tap a fish to send the hook to it"** option for the youngest players. Decided against for now, kept for later.
- [ ] **Bite-timing tap** (decided against: the bite stays automatic).
- [ ] **Bigger fish draw harder questions** from the top of the chosen range, without ever leaving the range. Decided against for now.
- [ ] **Fish respawn or longer rounds.** Today a round is about 10 fish with no respawn. The count may need adjusting once there is playtest data.
- [ ] **Parent override of timer sensitivity** (grace time and drain) in settings, separate from Relaxed Mode.
- [ ] **Custom number ranges** instead of only the four presets.
- [ ] **Mixed-operation mode unlocked after practicing each operation.** Operations can be mixed freely in settings today.
- [ ] **Streak celebrations** for several correct answers in a row (only a short "Nice!" appears now).
- [ ] **Escape animation:** the spec says the fish "waves and swims off". Today it dives, then swims away fast.
- [ ] **Per-fish fight overrides.** The mechanism exists, but every species uses its size-class values. Make rare fish more distinct (deeper, longer to reach, different pacing).
- [ ] **Fish do not collide or avoid each other.** They can overlap on screen.

## Learning and data

- [ ] **Adaptive difficulty:** track accuracy and response time per fact, resurface missed facts, aim for about 80% success, and adjust pacing before changing the math range.
- [ ] **User profiles** for a shared family device, with per-child settings and collections.
- [ ] **Progress and stats views** for parents and teachers (what the child struggles with, practice time).
- [ ] **Read answer choices aloud**, not only the question.

## Content and progression

- [ ] **More locations** (river, lake, ocean, and so on) with different fish pools, water color, time of day, weather and swim layouts. Check that no location makes catches easier.
- [ ] **A location select screen**, and **unlock rules** (by total catches or collection completion, never by math performance). All locations are meant to be unlocked at first.
- [ ] **More species** and a fuller rarity system (rarity tiers in the collection book, "new fish!" moments beyond the first catch).
- [ ] **Cosmetics:** outfits and hats, rod and reel skins, bobber styles, boat or dock designs. Nothing may change gameplay.
- [ ] **The aquarium:** display caught fish and decorations.
- [ ] **External art:** swap procedural fish for image assets (CC0 packs, commissioned art, or generated backgrounds) through the existing `sprite` field, if the procedural look is not enough.

## Audio

- [ ] **Background music and water ambience** (only short effects exist, no loops).
- [ ] **Separate volume controls** for effects, music and speech.

## Polish and housekeeping

- [ ] **A `.gitignore`** for `.DS_Store` and the `.claude/.cc-writes` cache folder.
- [ ] **Remove or document leftovers:** the `hitboxes` debug option and `window.__game` are for development only.
- [ ] **A first-run hint** or tutorial for the very first cast.
- [ ] **Localization.** All text and read-aloud are English only.
