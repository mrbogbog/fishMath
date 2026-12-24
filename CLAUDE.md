# Fishing math game: notes for Claude

A fishing-themed math game for children aged 5 and up. Plain JavaScript (ES modules, JSDoc), no build step, no runtime dependencies, hosted as static files (GitHub Pages). Read [README.md](README.md) for how it works, [overview.md](overview.md) for the spec and decision log, [STYLE.md](STYLE.md) for the visual rules, and [TODO.md](TODO.md) for the **development path**.

## Development path (follow this order)

[TODO.md](TODO.md) groups all remaining work into nine stages, each ending in a checkpoint. Work through them in order, one stage at a time, and when the user asks for a commit after a stage, give it a version name (tag `v0.N`) and a list of what changed:

1. Housekeeping and hosting (gitignore, GitHub Pages, CI, dev leftovers, hidden-tab pause)
2. Fight pop-up and first-run experience
3. Playtest and tuning
4. Mobile and touch
5. Profiles and saving (three profiles)
6. Character customization and progression (stars unlock cosmetics)
7. Visual polish
8. Learning depth
9. Content and longer-term (including a phonics and sight-words mode)

Tick items off in `TODO.md` as they are finished. Do not start the next stage unless asked.

## Conventions

- Game logic is pure and testable (injected rng, storage, audio, speech). Only `src/game.js` touches the DOM.
- Tunable numbers and content live in data: `src/tuning.json`, `scene.json`, `fish.json`, `presets.js`.
- Interface colors must keep passing the contrast tests in `test/accessibility.test.js`; every hex listed there must appear in `index.html`. Fish colors must stay distinguishable for color-blind players.
- Tutorial and first-time hint text always uses the shared `tutor` style (see STYLE.md, "Tutorial text").
- Math text must stay upright and plain (no italics) for readability.
- Cosmetics and progression never change gameplay or depend on math performance.
- Browser checks: the dev server is `fish-dev` in `.claude/launch.json`.

## Running tests

```bash
npm test
```

In a sandbox where Node cannot read the OpenSSL config, use `OPENSSL_CONF=/dev/null node --test`.
