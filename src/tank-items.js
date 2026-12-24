// The fish tank cosmetics: sand, bubblers, decorations, plants and frames (frames are in tank-frames.js).
//
// HOW TO ADD ONE: append an object to the right list below.
//   decor / plants / bubblers: { id: 'my-thing', name: 'My Thing', draw: () => '<svg markup>' }
//   sand: { id, name, base: '#hex', specks: ['#hex', ...], glow?: true, sparkle?: true }
// `id` is saved in profiles, so never change one after release. `stars` is how many stars unlock it
// (leave it out to use the default curve for that position). Items are listed from simple to fancy, so later
// ones unlock at higher star levels. Nothing here changes how the game plays.
//
// Drawing space: the tank is 400 x 250 (see aquarium.js). Decorations, plants and bubblers are drawn around
// the origin (0, 0), which is the middle of their base on the sand; they grow upward (negative y) and are
// about 40 to 80 units tall. The tank places and scales them. Outlines use the same dark ink as the rest of the art.

import { STAR_CURVE } from './cosmetic-items.js';
import { FRAMES } from './tank-frames.js';

const n = (v) => Math.round(v * 100) / 100;
const INK = '#1b2a35';
const path = (d, fill, w = 2) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const line = (d, color = INK, w = 2) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const circle = (cx, cy, r, fill, w = 2) => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const ell = (cx, cy, rx, ry, fill, w = 2) => `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const rect = (x, y, w, h, fill, r = 2, sw = 2) => `<rect x="${n(x)}" y="${n(y)}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
const poly = (...pts) => `M ${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join(' L ')} Z`;
/** Sway gently around the base (origin). */
const sway = (inner, deg = 4, dur = 4, delay = 0) =>
  `<g><animateTransform attributeName="transform" type="rotate" values="${-deg} 0 0;${deg} 0 0;${-deg} 0 0" dur="${dur}s" begin="${-delay}s" repeatCount="indefinite"/>${inner}</g>`;
/** One blade or leaf: a curved ribbon from the base at x to a tip. */
const blade = (x, h, lean, wd, fill) => path(`M ${x - wd} 0 Q ${x - wd + lean * 0.3} ${-h * 0.55} ${x + lean} ${-h} Q ${x + wd + lean * 0.3} ${-h * 0.55} ${x + wd} 0 Z`, fill, 1.8);
const glint = (x, y, r = 2) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="#ffffff" opacity=".8"/>`;

// ---------------------------------------------------------------------------------------------- sand
/** Floor colors. `specks` are the chunky pebbles scattered over the base color. */
const SAND = [
  { id: 'plain', name: 'Plain Sand', base: '#e8cf9a', specks: ['#d1b57c', '#f6e3b5', '#c9a96a'] },
  { id: 'gravel', name: 'Gray Gravel', base: '#8d96a3', specks: ['#6d7683', '#b5bcc6', '#4f5864'] },
  { id: 'pink', name: 'Pink Sand', base: '#ffb3d1', specks: ['#ff8fba', '#ffd6e7', '#f06aa0'] },
  { id: 'river', name: 'River Stones', base: '#7a8a6b', specks: ['#5e6d52', '#a3b08f', '#8a7d6a', '#b8aa90'] },
  { id: 'black', name: 'Black Sand', base: '#33334a', specks: ['#4f4f6e', '#1f1f2c', '#6e6e92'] },
  { id: 'blue-glass', name: 'Blue Glass', base: '#2f86e0', specks: ['#7cc4ff', '#1e5fb0', '#c3e5ff'], sparkle: true },
  { id: 'candy', name: 'Rainbow Candy', base: '#ff9fc8', specks: ['#ff5c8a', '#ffe14d', '#2ee6c5', '#8a5cff', '#ff9f43'] },
  { id: 'gold', name: 'Gold Nuggets', base: '#c8941a', specks: ['#ffe14d', '#f7c948', '#8f6410'], sparkle: true },
  { id: 'glow', name: 'Glow Stones', base: '#1d2b4f', specks: ['#2ee6c5', '#9cff6b', '#59f0ff'], glow: true },
  { id: 'gems', name: 'Crystal Gems', base: '#6b3fd6', specks: ['#ff6bd6', '#59f0ff', '#ffffff', '#ffe14d'], sparkle: true, glow: true },
];

// ---------------------------------------------------------------------------------------------- bubblers
/** Bubble makers. `mouth` is where bubbles leave (in the item's own space), `bubbles` the bubble colors. */
const BUBBLERS = [
  { id: 'air-stone', name: 'Air Stone', mouth: { x: 0, y: -12 }, bubbles: ['#ffffff'],
    draw: () => ell(0, -6, 14, 7, '#a9b4c2') + ell(-3, -9, 5, 2.5, '#d6dde6', 1) + line('M 8 -8 L 14 -10', '#6d7683', 1.6) },
  { id: 'clam', name: 'Giant Clam', mouth: { x: 0, y: -26 }, bubbles: ['#ffffff', '#d6f5ff'],
    draw: () => path('M -22 0 Q -26 -22 0 -30 Q 26 -22 22 0 Z', '#ffd0e0')
      + line('M -14 0 L -12 -22 M 0 0 L 0 -27 M 14 0 L 12 -22', '#e88aab', 1.8) + ell(0, -6, 7, 5, '#ffffff') },
  { id: 'chest', name: 'Treasure Chest', mouth: { x: 0, y: -34 }, bubbles: ['#fff3a8', '#ffffff'],
    draw: () => rect(-22, -22, 44, 22, '#a35f2a', 3) + path('M -22 -22 Q 0 -44 22 -22 Z', '#c47a35')
      + rect(-4, -26, 8, 10, '#ffe14d', 2, 1.6) + line('M -22 -12 L 22 -12', INK, 1.6) + glint(-12, -30, 2) },
  { id: 'skull', name: 'Pirate Skull', mouth: { x: 10, y: -36 }, bubbles: ['#ffffff'],
    draw: () => path('M -18 0 L -18 -14 Q -22 -32 0 -34 Q 22 -32 18 -14 L 18 0 Z', '#f1ead8') + circle(-8, -20, 5, '#1b2a35', 0) + circle(8, -20, 5, '#1b2a35', 0)
      + path('M -2 -12 L 2 -12 L 0 -8 Z', '#1b2a35', 1) + line('M -10 0 L -10 -6 M 0 0 L 0 -6 M 10 0 L 10 -6', INK, 1.6) },
  { id: 'diver', name: 'Little Diver', mouth: { x: 12, y: -52 }, bubbles: ['#ffffff', '#c9f1ff'],
    draw: () => rect(-10, -30, 20, 30, '#e8a33a', 5) + circle(0, -40, 13, '#ffd37a') + circle(0, -40, 7, '#59cfff', 1.8) + glint(-3, -43, 2)
      + rect(-8, -8, 16, 5, '#a86d10', 1.5, 1.6) + line('M 11 -46 Q 18 -50 16 -58', INK, 1.8) },
  { id: 'volcano', name: 'Mini Volcano', mouth: { x: 0, y: -48 }, bubbles: ['#ff9f43', '#ffe14d', '#ffffff'],
    draw: () => path('M -30 0 L -9 -44 L 9 -44 L 30 0 Z', '#7d5a46') + path('M -9 -44 Q 0 -40 9 -44 Q 0 -50 -9 -44 Z', '#ff6b3d', 1.8) + line('M -8 -2 L -3 -30 M 12 -2 L 6 -26', '#a7826a', 1.6) },
  { id: 'submarine', name: 'Toy Submarine', mouth: { x: 6, y: -52 }, bubbles: ['#ffffff', '#ffe99a'],
    draw: () => rect(-4, -50, 6, 12, '#d9a321', 2, 1.8) + ell(0, -24, 30, 16, '#ffd23f') + circle(-10, -24, 5, '#59cfff', 1.8) + circle(6, -24, 5, '#59cfff', 1.8)
      + path('M 28 -24 L 38 -34 L 38 -14 Z', '#d9a321') + glint(-12, -26, 1.6) },
  { id: 'tiki', name: 'Tiki Head', mouth: { x: 0, y: -62 }, bubbles: ['#ffffff', '#ffd9a8'],
    draw: () => rect(-16, -60, 32, 60, '#a8683a', 6) + rect(-12, -52, 24, 6, '#6d3f1d', 2, 1.4) + circle(-6, -36, 4, '#ffe14d', 1.6) + circle(6, -36, 4, '#ffe14d', 1.6)
      + rect(-8, -24, 16, 8, '#6d3f1d', 3, 1.6) + line('M -8 -20 L 8 -20', '#ffe14d', 1.4) + path('M -16 -60 L 0 -70 L 16 -60 Z', '#ff5c8a', 1.8) },
  { id: 'dragon', name: 'Dragon Statue', mouth: { x: 18, y: -50 }, bubbles: ['#9cff6b', '#ffffff', '#2ee6c5'],
    draw: () => path('M -22 0 L -22 -26 Q -20 -44 0 -46 L 18 -46 Q 26 -44 26 -38 L 18 -34 L 24 -30 L 8 -26 L 8 0 Z', '#3fb36b')
      + circle(2, -38, 3, '#ffe14d', 1.4) + path('M -10 -46 L -6 -58 L -2 -46 Z M 2 -46 L 6 -58 L 10 -46 Z', '#2a8a50', 1.6) + line('M -22 -10 L 8 -10 M -22 -20 L 8 -20', '#2a8a50', 1.6) },
  { id: 'crystal-ball', name: 'Rainbow Orb', mouth: { x: 0, y: -52 }, bubbles: ['#ff5c8a', '#ffe14d', '#2ee6c5', '#8a5cff', '#59cfff'],
    draw: () => rect(-14, -8, 28, 8, '#8a5cff', 3) + circle(0, -30, 22, '#cdb9ff') + path('M -16 -30 Q 0 -52 16 -30', 'none', 3).replace('stroke="#1b2a35"', 'stroke="#ffe14d"')
      + glint(-9, -40, 3.5) + circle(0, -26, 5, '#ff5c8a', 1.4) },
];

// ---------------------------------------------------------------------------------------------- decorations
const DECOR = [
  { id: 'rocks', name: 'Rock Pile',
    draw: () => path('M -34 0 Q -34 -20 -16 -24 Q -2 -26 6 -14 L 8 0 Z', '#8d96a3') + path('M -4 0 Q -2 -34 16 -38 Q 34 -36 36 0 Z', '#a7b0bd') + path('M -20 0 Q -16 -12 -8 -14', 'none', 1.6) + glint(18, -28, 2.4) },
  { id: 'shell', name: 'Giant Shell',
    draw: () => path('M -26 0 Q -34 -34 0 -46 Q 34 -34 26 0 Z', '#ffc4d8') + line('M -16 0 L -14 -34 M -5 0 L -4 -42 M 6 0 L 5 -42 M 17 0 L 14 -34', '#e88aab', 1.8) + circle(0, -8, 6, '#ffffff') },
  { id: 'anchor', name: 'Old Anchor',
    draw: () => line('M 0 0 L 0 -52', '#6d7683', 7) + line('M 0 0 L 0 -52', '#a9b4c2', 3.2) + line('M -16 -42 L 16 -42', '#6d7683', 6) + line('M -16 -42 L 16 -42', '#a9b4c2', 2.6)
      + line('M -26 -14 Q -22 4 0 -2 Q 22 4 26 -14', '#6d7683', 6) + line('M -26 -14 Q -22 4 0 -2 Q 22 4 26 -14', '#a9b4c2', 2.6) + circle(0, -56, 6, 'none', 3) },
  { id: 'pot', name: 'Tipped Pot',
    draw: () => path('M -20 0 L -26 -26 Q 0 -34 26 -26 L 20 0 Z', '#d9763a') + rect(-28, -34, 56, 9, '#ea8c4f', 3) + line('M -14 -4 L -17 -24', '#a8501f', 1.6) + glint(14, -18, 2) },
  { id: 'barrel', name: 'Sunken Barrel',
    draw: () => path('M -20 0 Q -26 -22 -20 -44 L 20 -44 Q 26 -22 20 0 Z', '#a35f2a') + line('M -23 -12 L 23 -12 M -23 -32 L 23 -32', '#5a3a22', 3) + line('M -8 0 L -8 -44 M 8 0 L 8 -44', '#7d4a1f', 1.4) + ell(0, -44, 20, 5, '#c47a35') },
  { id: 'castle', name: 'Sand Castle',
    draw: () => rect(-34, -34, 24, 34, '#f0d9a0', 2) + rect(10, -34, 24, 34, '#f0d9a0', 2) + rect(-14, -50, 28, 50, '#f6e3b5', 2)
      + path('M -34 -34 L -34 -42 L -28 -42 L -28 -38 L -22 -38 L -22 -42 L -16 -42 L -16 -34 Z', '#f0d9a0', 1.6) + path('M 16 -34 L 16 -42 L 22 -42 L 22 -38 L 28 -38 L 28 -42 L 34 -42 L 34 -34 Z', '#f0d9a0', 1.6)
      + path('M -14 -50 L 0 -66 L 14 -50 Z', '#ff5c8a') + path('M -6 0 L -6 -16 Q 0 -24 6 -16 L 6 0 Z', '#7d5a46', 1.8) + line('M 0 -66 L 0 -76', INK, 2) + path('M 0 -76 L 10 -72 L 0 -68 Z', '#ffe14d', 1.4) },
  { id: 'ruins', name: 'Greek Ruins',
    draw: () => rect(-36, -6, 72, 6, '#d8d2c2', 1.5) + rect(-30, -50, 12, 44, '#f1ecdc', 1.5) + rect(18, -34, 12, 28, '#f1ecdc', 1.5) + rect(-34, -56, 20, 6, '#d8d2c2', 1.5) + rect(14, -40, 20, 6, '#d8d2c2', 1.5)
      + line('M -26 -46 L -26 -10 M 24 -30 L 24 -10', '#c9c2ad', 1.4) + path('M 0 0 L 4 -12 L 12 -10 L 14 0 Z', '#d8d2c2', 1.6) },
  { id: 'moai', name: 'Stone Head',
    draw: () => path('M -18 0 L -22 -40 Q -22 -66 -4 -68 Q 20 -66 22 -40 L 18 0 Z', '#8f98a4') + rect(-16, -46, 28, 6, '#6d7683', 2, 1.6) + path('M -2 -42 L 4 -34 L -4 -32 Z', '#6d7683', 1.6)
      + line('M -14 -54 L -4 -54 M 4 -54 L 14 -54', '#4f5864', 2.4) + line('M -10 -26 L 10 -26', '#4f5864', 2) },
  { id: 'pineapple', name: 'Pineapple House',
    draw: () => ell(0, -30, 24, 32, '#ffc233') + line('M -20 -44 L 20 -16 M 20 -44 L -20 -16 M -22 -30 L 22 -30', '#d98f12', 1.4) + path('M -14 -58 L -8 -76 L 0 -62 L 8 -76 L 14 -58 Z', '#3fb36b', 1.8)
      + circle(0, -14, 7, '#59cfff', 1.8) + path('M -5 0 L -5 -10 L 5 -10 L 5 0 Z', '#7d4a1f', 1.4) },
  { id: 'pirate-ship', name: 'Pirate Ship',
    draw: () => path('M -50 -22 L 50 -22 L 38 0 L -38 0 Z', '#8a4f22') + line('M -40 -12 L 40 -12', '#5a3a22', 1.6) + line('M 0 -22 L 0 -78', '#5a3a22', 4)
      + path('M -3 -74 Q -34 -62 -26 -34 L -3 -34 Z', '#f6f1e2', 1.8) + path('M 3 -70 Q 34 -58 28 -34 L 3 -34 Z', '#f6f1e2', 1.8) + path('M 0 -78 L 18 -73 L 0 -68 Z', '#1b2a35', 1) + circle(-22, -12, 3, '#d9a321', 1.4) + circle(0, -12, 3, '#d9a321', 1.4) + circle(22, -12, 3, '#d9a321', 1.4) },
  { id: 'lighthouse', name: 'Mini Lighthouse',
    draw: () => path('M -20 0 L -12 -52 L 12 -52 L 20 0 Z', '#ffffff') + path('M -17 -14 L -15 -26 L 15 -26 L 17 -14 Z M -13 -40 L -12 -52 L 12 -52 L 13 -40 Z', '#ff3d81', 1.8)
      + rect(-14, -62, 28, 10, '#ffe14d', 2, 1.8) + path('M -16 -62 L 0 -76 L 16 -62 Z', '#6d7683') + rect(-3, -12, 6, 12, '#5a3a22', 1.5, 1.4) + glint(-6, -58, 2) },
  { id: 'atlantis', name: 'Golden Temple',
    draw: () => rect(-44, -8, 88, 8, '#ffd23f', 2) + rect(-38, -16, 76, 8, '#f7c948', 2) + rect(-30, -52, 10, 36, '#ffe99a', 2) + rect(-10, -52, 10, 36, '#ffe99a', 2) + rect(10, -52, 10, 36, '#ffe99a', 2) + rect(30, -52, 10, 36, '#ffe99a', 2)
      + path('M -40 -52 L 0 -76 L 40 -52 Z', '#ffd23f') + circle(0, -62, 6, '#59f0ff', 1.8) + glint(-4, -64, 2) + circle(-40, -20, 4, '#ff6bd6', 1.4) + circle(40, -20, 4, '#59f0ff', 1.4) },
];

// ---------------------------------------------------------------------------------------------- plants
const PLANTS = [
  { id: 'tape-grass', name: 'Tape Grass',
    draw: () => sway(blade(-14, 54, -6, 3, '#3fb36b') + blade(-4, 66, 4, 3, '#2f9a5a') + blade(7, 58, -3, 3, '#4cc77a') + blade(16, 48, 8, 3, '#3fb36b'), 5, 4) },
  { id: 'moss', name: 'Java Moss',
    draw: () => ell(-12, -10, 14, 11, '#4f9d4a') + ell(8, -12, 16, 13, '#5fb259') + ell(-2, -22, 12, 9, '#6cc467') + glint(4, -26, 2) },
  { id: 'kelp', name: 'Green Kelp',
    draw: () => sway(path('M -5 0 Q -16 -24 -4 -46 Q 6 -66 -2 -88 Q 10 -66 4 -46 Q 14 -24 5 0 Z', '#4cae5c'), 6, 5) + sway(path('M 16 0 Q 8 -20 18 -38 Q 26 -52 20 -66 Q 32 -50 26 -36 Q 34 -18 26 0 Z', '#3a9a4b'), 7, 4, 1.5) },
  { id: 'sword', name: 'Amazon Sword',
    draw: () => sway(blade(0, 58, -22, 9, '#2f9a5a') + blade(0, 64, 0, 9, '#3fb36b') + blade(0, 58, 22, 9, '#2f9a5a') + blade(0, 46, -36, 7, '#4cc77a') + blade(0, 46, 36, 7, '#4cc77a'), 3, 5) },
  { id: 'ribbon', name: 'Red Ribbon Weed',
    draw: () => sway(path('M -8 0 Q -22 -30 -6 -52 Q 8 -74 -4 -96 Q 16 -70 6 -50 Q 20 -28 2 0 Z', '#e0485a'), 7, 4.5) + sway(path('M 12 0 Q 4 -22 14 -40 Q 22 -56 14 -72 Q 30 -54 22 -38 Q 30 -18 22 0 Z', '#c4324a'), 8, 3.6, 1) },
  { id: 'tube-sponge', name: 'Tube Sponge',
    draw: () => rect(-18, -44, 12, 44, '#ffd23f', 6) + rect(-3, -58, 13, 58, '#ffc233', 6) + rect(12, -36, 11, 36, '#ffd23f', 5) + ell(-12, -44, 6, 2.6, '#a8780f', 1.4) + ell(3.5, -58, 6.5, 2.8, '#a8780f', 1.4) + ell(17.5, -36, 5.5, 2.4, '#a8780f', 1.4) },
  { id: 'fan-coral', name: 'Fan Coral',
    draw: () => sway(path('M -4 0 L -4 -14 Q -40 -34 -30 -66 Q 0 -86 30 -66 Q 40 -34 4 -14 L 4 0 Z', '#ff7ab8') + line('M 0 -14 L 0 -76 M 0 -14 L -22 -62 M 0 -14 L 22 -62', '#d94c8f', 1.6), 2.5, 6) },
  { id: 'anemone', name: 'Sea Anemone',
    draw: () => rect(-10, -16, 20, 16, '#c45a2a', 4) + sway(blade(-8, 38, -10, 3, '#ff9f43') + blade(-3, 44, -3, 3, '#ffb347') + blade(3, 44, 3, 3, '#ff9f43') + blade(8, 38, 10, 3, '#ffb347') + blade(0, 36, 0, 3, '#ffd37a'), 7, 2.6) },
  { id: 'brain-coral', name: 'Brain Coral',
    draw: () => path('M -30 0 Q -34 -34 0 -38 Q 34 -34 30 0 Z', '#ffa3b8') + line('M -22 -8 Q -14 -22 -6 -10 Q 2 -26 10 -12 Q 18 -24 22 -8 M -14 -26 Q -6 -32 2 -26', '#e0647f', 1.8) + glint(-12, -28, 2.4) },
  { id: 'staghorn', name: 'Staghorn Coral',
    draw: () => path('M -4 0 L -4 -30 L -22 -52 L -16 -56 L -2 -40 L -2 -66 L 4 -66 L 4 -36 L 20 -58 L 26 -52 L 4 -26 L 4 0 Z', '#ff8a5c') + circle(-20, -54, 3, '#ffd0a8', 1.4) + circle(23, -55, 3, '#ffd0a8', 1.4) + circle(1, -68, 3.5, '#ffd0a8', 1.4) },
  { id: 'rainbow-reef', name: 'Rainbow Garden',
    draw: () => sway(blade(-24, 50, -8, 4, '#ff5c8a') + blade(-10, 70, 4, 4, '#ffe14d') + blade(4, 62, -4, 4, '#2ee6c5') + blade(18, 74, 6, 4, '#8a5cff') + blade(30, 46, 10, 4, '#ff9f43'), 4, 4)
      + ell(-34, -8, 9, 7, '#59cfff') + ell(34, -8, 9, 7, '#ff6bd6') },
  { id: 'glow-jelly', name: 'Glow Jelly Plant', glow: true,
    draw: () => sway(line('M 0 0 Q -12 -30 0 -58 Q 10 -80 0 -100', '#2ee6c5', 4) + circle(-6, -34, 6, '#9cff6b') + circle(5, -58, 7, '#59f0ff') + circle(-2, -82, 8, '#ffffff', 1.8) + circle(10, -72, 4, '#9cff6b', 1.4) + circle(-12, -64, 4, '#59f0ff', 1.4), 5, 5)
      + sway(line('M 14 0 Q 26 -24 16 -46', '#2ee6c5', 3.4) + circle(16, -48, 6, '#59f0ff'), 6, 3.4, 1) },
];

// ---------------------------------------------------------------------------------------------- unlock levels
/** Starters are free; the rest follow the shared star curve, offset a little so categories do not unlock together. */
function withStars(list, starters, offset) {
  return list.map((item, i) => ({ ...item, stars: item.stars ?? (i < starters ? 0 : (STAR_CURVE[Math.min(i + 3 - starters, STAR_CURVE.length - 1)] ?? 0) + offset) }));
}

/** The tank categories, in the order the Aquarium screen shows them. `optional`: the tank may have none of it. */
export const TANK_SLOTS = [
  { id: 'decor', label: 'Decorations', optional: true },
  { id: 'plants', label: 'Plants', optional: true },
  { id: 'bubbler', label: 'Bubbler', optional: false },
  { id: 'sand', label: 'Sand', optional: false },
  { id: 'frame', label: 'Frames', optional: false },
];

export const TANK_ITEMS = {
  decor: withStars(DECOR, 0, 0),
  plants: withStars(PLANTS, 0, 1),
  bubbler: withStars(BUBBLERS, 1, 2),
  sand: withStars(SAND, 1, 3),
  frame: FRAMES, // drawn by tank-frames.js: the glass border around the water
};

export const DEFAULT_TANK_ITEMS = { decor: null, plants: null, bubbler: 'air-stone', sand: 'plain', frame: 'bezel' };
