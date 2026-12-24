# Visual style guide: Arcade Pop

Chosen by tester vote on `design/proposals.html` (interface D, character D, fish D). The reference implementations are `design/themes.js` (interface) and `design/styles.js` (character and fish). When this guide and the code disagree, fix the one that is wrong.

**In one line:** loud, glossy and friendly. Thick outlines, hard-edged cel shading, saturated color, bold italic headings. Carnival arcade, not nature documentary.

## Principles

1. **Readable first.** Every shape must be recognisable at a glance and at small sizes (a phone screen). Bold outlines and simple forms beat detail.
2. **Cel shading, not gradients.** Light and shadow are hard-edged bands, not smooth blends.
3. **One light source:** from above. Highlights sit on top, shade on the bottom.
4. **Meaning never depends on color alone.** Keep shape, pattern, text or icons alongside color (species differ by shape and pattern; wrong answers are struck through; the right answer gets a star).
5. **Gentle, never scary.** Rounded shapes, big friendly eyes, no harsh or dark imagery.

## Interface

| Token | Value | Use |
|---|---|---|
| Backdrop | `#1b0b3a` | Page and screen background |
| Panel | `#2d1463` | Cards, question panel, dialogs |
| Panel text | `#ffffff` | Main text (15.1:1) |
| Secondary text | `#d7c6ff` | Notes, hints (9.6:1) |
| Accent | `#ffe14d` | Highlights, hint answer, stars |
| Button | `#ff3d81` with text `#1b0b3a` | Primary buttons (5.4:1; white text would fail) |
| Answer button | `#ffffff` with text `#1b0b3a` | Answer choices |
| Locked answer | `#6b5a9e` with text `#ffffff` | Struck through |
| Meter | track `#1b0b3a`, fill `#2ee6c5` | Reeling progress |
| Outline | `#ffffff`, 4 px | Panels, buttons, answers |

- **Shape:** corner radius 14 px. A hard drop shadow `0 6px 0 #0d0520`, never a soft blur.
- **Type:** headings in Arial Black or Impact, uppercase and italic. Body in a rounded sans. Questions are the largest text on screen.
- **Contrast:** all text must meet WCAG AA (4.5:1). `test/design.test.js` checks the palette. Re-run it after any color change.
- **Touch:** targets at least 48 px on phones. Focus outlines stay clearly visible (the yellow outline already used).
- **Motion:** every animation must be disabled under "reduce motion".

## Character (the angler)

- **Outline:** `#1b2a35`, 3.4 px (in a 190 x 200 drawing), round joins and caps.
- **Shading:** each shape has three bands. Top 34% lightened 35%, middle the base color, bottom 26% darkened 25%.
- **Eyes:** 25% larger than a realistic proportion, white with a colored iris, dark pupil and a white highlight.
- **Face:** simple brow, small nose bump, a smile, a soft pink cheek. Same face on every costume.
- **Customization slots:** skin, hair color and eye color are palette choices. Hair style, hat, coat, boots (which include the pants) and rod are swappable items, 15 of each (three free), listed from simple to intricate in `src/cosmetic-items.js`. Every item must use the shared anchor points of the base figure so any combination fits, use the same outline and cel shading as the rest of the figure, and keep any pattern clipped to its shape. Rods are at least 3 units thick so their color shows inside the outline.
- **Scale:** a small figure on the dock, about 10 to 15% of the scene height.

## Fish

- **Outline:** `#1b2a35`, 3.4 px, also on the body edge.
- **Shading:** the same three-band cel shading on body and fins.
- **Gloss:** a white curved highlight on the upper body at 55% opacity, clipped to the body.
- **Eyes:** large (radius about 38% of the body half-height, 4.6 to 8 px), white with a dark pupil and a highlight.
- **Drop shadow:** a hard offset shadow, `0 3px 0` at 45% opacity.
- **Species:** keep shape and pattern as the identifiers: tail, dorsal fin, pattern, whiskers and gill spot. No two species share the same combination. Patterns must keep at least 1.4:1 luminance contrast against the body for every kind of color vision (`test/accessibility.test.js`).
- **Size:** size class sets visual size, which signals difficulty. Do not change this.

## Scene

The proposal showed fish on a bright backdrop (`#3ee0ff` to `#2b7bff` to `#4b2bd9`). The game scene still uses the earlier natural palette, so one of these decisions is open:

- Move the scene to the saturated palette to match the style, or
- Keep a calmer water color but add the same outline weight and hard-edged light bands to the seabed, rocks, dock and waves, so everything feels like one world.

Whichever is chosen, keep enough contrast that fish stand out from the water (check against all three kinds of color blindness) and keep the depth tint idea: deeper water is darker and cooler.

## Not yet decided

- Final scene palette (above) and the painted or flat treatment of backgrounds and the menu art.
- Whether fish become raster sprites or stay vector in this style (vector fits Arcade Pop well, and is cheaper on phones than rebuilding detail every frame).
- Item art for hats, coats, boots and rods beyond the three examples each.

## Tutorial text

All tutorial and how-to-start text uses one style: a **bobbing yellow bubble** (`#ffe14d`, dark `#1b0b3a` text, 4px dark outline, hard shadow, gentle up-and-down bob). In code this is the `tutor` class. It is used for "Click the water to cast your line!", the first-fight answer hint, the stars note, and the aquarium hints. Any new tutorial text must use it too. Where a hint points at something, put arrows (▼ or ▲) inside the bubble. The bob stops under reduced motion.
