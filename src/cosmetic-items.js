// The cosmetic items for the angler: hair, hats, coats, boots (with pants) and fishing poles.
//
// HOW TO ADD ONE: append an object to the right list below.
//   { id: 'my-hat', name: 'My Hat', stars: 40, draw: (p, c) => '<svg markup>' }
// `id` is saved in profiles, so never change one after release. `stars` is how many stars unlock it
// (leave it out to use the default curve for that position). The first three items of every list are
// the free starters. Items are listed from simple to intricate, so later ones are higher level.
//
// Every item is drawn in the 190 x 200 coordinate space of the angler (see STYLE.md), using the shared
// anchor points of the base figure so any combination fits:
//   head: ellipse centered (74, 70), radius 17 x 19, top at y 51      neck: x 68 to 82, y 84 to 96
//   torso: TORSO below, y 91 to 155                                    legs: x 60 and 84, y 138 to 174
//   boots rest on y 186                                                 rod: from the hand (112, 121) to the tip (182, 44)
// `p` is the painter (outlines and cel shading); `c` holds the player's chosen skin, hair and eyes colors.
// Items only ever change how the angler looks, never how the game plays.

import { capsule, ellipse, light, dark } from './art.js';

const n = (v) => Math.round(v * 100) / 100;
const poly = (...pts) => `M ${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join(' L ')} Z`;
/** A five-point star path. */
const star = (cx, cy, r, inner = r * 0.45) =>
  poly(...Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? inner : r;
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  }));
const dot = (x, y, r, color) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${color}"/>`;
const stroke = (d, color, w = 1.6, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const mirror = (x) => 148 - x; // the head is centered on x 74

/** Draw `inner` clipped to the shape `d` (for stripes and patterns). */
function clipped(p, d, inner) {
  p.clips = (p.clips ?? 0) + 1;
  const id = `${p.id}k${p.clips}`;
  p.addDef(`<clipPath id="${id}"><path d="${d}"/></clipPath>`);
  return `<g clip-path="url(#${id})">${inner}</g>`;
}
/** A filled shape with a pattern on it (clipped to the shape) and the outline on top. */
const patterned = (p, d, base, inner) => p.path(d, base) + clipped(p, d, inner) + p.line(d);

// ---------- hair ----------
// `back` is drawn behind the head, `front` over the forehead. Both use the player's hair color.

const FRONT_SHORT = 'M 55 70 C 51 47 70 39 85 46 C 93 50 93 60 91 67 C 86 58 72 55 62 60 C 58 63 57 66 55 70 Z';

const hair = [
  { id: 'short', name: 'Short', front: (p, c) => p.path(FRONT_SHORT, c.hair) },
  {
    id: 'curly',
    name: 'Curly',
    back: (p, c) => {
      const puffs = [[58, 58, 10], [71, 49, 11], [85, 53, 10], [52, 71, 8], [91, 63, 6.5]];
      return puffs.map(([x, y, r]) => `<path d="${ellipse(x, y, r, r)}" fill="#1b2a35" stroke="#1b2a35" stroke-width="${p.sw * 2}" stroke-linejoin="round"/>`).join('')
        + puffs.map(([x, y, r]) => `<path d="${ellipse(x, y, r, r)}" fill="${p.fill(c.hair)}"/>`).join('');
    },
  },
  {
    id: 'long',
    name: 'Long',
    back: (p, c) => p.path('M 56 62 C 41 78 43 106 49 114 L 67 105 L 64 68 Z', c.hair),
    front: (p, c) => p.path(FRONT_SHORT, c.hair),
  },
  { id: 'buzz', name: 'Buzz cut', front: (p, c) => p.path('M 56 63 C 54 49 62 43 74 42 C 86 42 94 49 92 63 C 88 57 82 53 74 53 C 66 53 60 57 56 63 Z', c.hair) },
  {
    id: 'bob',
    name: 'Bob',
    back: (p, c) => p.path('M 55 56 C 40 62 40 92 50 98 H 67 V 60 Z', c.hair),
    front: (p, c) => p.path('M 55 72 C 49 46 71 38 87 45 C 95 50 94 61 91 67 L 80 58 L 70 63 L 62 58 Z', c.hair),
  },
  {
    id: 'ponytail',
    name: 'Ponytail',
    back: (p, c) => p.path('M 58 52 C 36 44 24 68 36 94 C 44 80 48 70 60 62 Z', c.hair) + dot(57, 56, 3.4, '#ff3d81'),
    front: (p, c) => p.path(FRONT_SHORT, c.hair),
  },
  {
    id: 'pigtails',
    name: 'Pigtails',
    back: (p, c) =>
      p.path('M 54 60 C 36 60 30 84 38 100 C 48 90 52 78 60 68 Z', c.hair) + p.path('M 60 50 C 46 36 28 48 32 68 C 44 62 52 58 62 56 Z', c.hair) + dot(55, 61, 3.2, '#ff3d81') + dot(59, 52, 3.2, '#ff3d81'),
    front: (p, c) => p.path(FRONT_SHORT, c.hair),
  },
  {
    id: 'bun',
    name: 'Top bun',
    back: (p, c) => p.path(ellipse(70, 38, 12, 11), c.hair),
    front: (p, c) => p.path(FRONT_SHORT, c.hair),
  },
  {
    id: 'spiky',
    name: 'Spiky',
    front: (p, c) => p.path('M 54 70 L 49 51 L 58 54 L 57 37 L 67 46 L 73 31 L 80 44 L 92 35 L 90 50 L 99 53 L 91 67 C 86 58 72 55 62 60 C 58 63 57 66 54 70 Z', c.hair),
  },
  {
    id: 'braid',
    name: 'Braid',
    back: (p, c) =>
      [[54, 70], [50, 80], [54, 90], [50, 100], [54, 110], [50, 119]].map(([x, y]) => p.path(ellipse(x, y, 6.6, 7.2), c.hair)).join('') + dot(52, 126, 3, '#ff3d81'),
    front: (p, c) => p.path(FRONT_SHORT, c.hair),
  },
  {
    id: 'mohawk',
    name: 'Mohawk',
    front: (p, c) => p.path('M 59 56 L 55 33 L 64 42 L 66 20 L 75 38 L 84 22 L 87 40 L 96 34 L 93 58 C 84 50 68 50 59 56 Z', c.hair),
  },
  {
    id: 'afro',
    name: 'Big afro',
    back: (p, c) => p.path(ellipse(72, 54, 35, 31), c.hair),
    front: (p, c) => [[62, 43, 8], [76, 38, 9], [90, 46, 7.5]].map(([x, y, r]) => p.path(ellipse(x, y, r, r), c.hair)).join(''),
  },
  {
    id: 'space-buns',
    name: 'Space buns',
    back: (p, c) => p.path(ellipse(58, 36, 10, 10), c.hair) + p.path(ellipse(86, 36, 10, 10), c.hair),
    front: (p, c) => p.path(FRONT_SHORT, c.hair) + dot(58, 36, 2.2, '#ffe14d') + dot(86, 36, 2.2, '#ffe14d'),
  },
  {
    id: 'pompadour',
    name: 'Pompadour',
    front: (p, c) =>
      p.path('M 55 70 C 46 40 66 24 90 32 C 104 38 100 56 91 67 C 86 58 72 55 62 60 C 58 63 57 66 55 70 Z', c.hair) + stroke('M 62 44 C 72 34 86 36 94 44', light(c.hair, 0.4), 2),
  },
  {
    id: 'mermaid-waves',
    name: 'Mermaid waves',
    back: (p, c) => p.path('M 57 58 C 38 68 48 82 40 96 C 34 108 48 114 42 128 C 56 126 64 114 60 102 C 68 92 66 78 67 66 Z', c.hair),
    front: (p, c) =>
      p.path('M 55 70 C 50 46 70 38 86 44 C 94 48 94 58 90 66 C 80 52 66 54 55 70 Z', c.hair)
      + p.path('M 58 53 q 5 -6 10 0 q -2 6 -5 7 q -3 -1 -5 -7 Z', '#ff9ec4'),
  },
];

// ---------- hats ----------

const hats = [
  {
    id: 'bucket',
    name: 'Bucket hat',
    draw: (p) => {
      const c = '#e8c547';
      return p.path('M 57 53 Q 58 33 74 32 Q 90 33 91 53 Z', c) + p.path('M 57.5 46 Q 74 52 90.5 46 L 91 53 Q 74 58 57 53 Z', dark(c, 0.3)) + p.path(ellipse(74, 54, 26, 5.5), c);
    },
  },
  {
    id: 'cap',
    name: 'Ball cap',
    draw: (p) => {
      const c = '#2f8f6a';
      return p.path('M 57 55 Q 58 35 75 35 Q 92 37 92 55 Z', c) + p.path('M 86 53 Q 108 51 110 58 Q 99 61 86 58 Z', dark(c, 0.2)) + dot(75, 35.5, 2, dark(c, 0.35));
    },
  },
  {
    id: 'straw',
    name: 'Straw hat',
    draw: (p) => {
      const c = '#e9d9a4';
      return p.path('M 60 53 Q 61 33 74 33 Q 88 33 89 53 Z', c) + p.path('M 60 47 Q 74 52 89 47 L 89 53 Q 74 57 60 53 Z', '#c0392b') + p.path(ellipse(74, 54, 33, 7), c);
    },
  },
  {
    id: 'beanie',
    name: 'Beanie',
    draw: (p) =>
      p.path('M 56 57 Q 52 29 74 29 Q 96 29 92 57 Z', '#d9503f')
      + p.path('M 55 51 Q 74 56 93 51 L 94 59 Q 74 64 54 59 Z', '#f4f4f4')
      + stroke('M 64 54 V 61 M 74 56 V 63 M 84 54 V 61', '#c9c9d4', 1.4)
      + p.path(ellipse(74, 25, 6.5, 6.5), '#f4f4f4'),
  },
  {
    id: 'visor',
    name: 'Sun visor',
    draw: (p) => p.path('M 57 53 Q 74 46 92 53 L 92 58 Q 74 51 57 58 Z', '#ffffff') + p.path('M 84 55 Q 108 52 111 61 Q 98 65 84 60 Z', '#ff3d81'),
  },
  {
    id: 'bandana',
    name: 'Bandana',
    draw: (p) => {
      const d = 'M 56 58 Q 55 41 74 39 Q 93 41 92 58 Q 74 50 56 58 Z';
      return p.path('M 57 53 L 42 48 L 47 56 L 41 64 L 58 60 Z', '#d9302a')
        + patterned(p, d, '#d9302a', [[64, 46], [74, 43], [84, 46], [69, 52], [80, 52]].map(([x, y]) => dot(x, y, 1.7, '#fff')).join(''));
    },
  },
  {
    id: 'sou-wester',
    name: "Sou'wester",
    draw: (p) => {
      const c = '#f4c20d';
      return p.path('M 58 54 Q 40 62 36 84 Q 54 80 64 64 Z', dark(c, 0.15))
        + p.path('M 58 55 Q 58 33 74 33 Q 90 33 91 55 Z', c)
        + p.path(ellipse(76, 54, 24, 5), dark(c, 0.1))
        + stroke('M 62 56 Q 63 70 66 76', '#1b2a35', 1.4);
    },
  },
  {
    id: 'cowboy',
    name: 'Cowboy hat',
    draw: (p) => {
      const c = '#a8743a';
      return p.path('M 60 52 Q 59 33 70 36 Q 74 40 78 36 Q 89 33 88 52 Z', c)
        + p.path('M 60 47 H 88 V 52 H 60 Z', '#5a3a22')
        + p.path('M 36 49 Q 48 60 74 59 Q 100 60 112 49 Q 100 54 90 49 L 58 49 Q 48 54 36 49 Z', c);
    },
  },
  {
    id: 'captain',
    name: "Captain's cap",
    draw: (p) =>
      p.path('M 56 52 L 57 37 Q 74 30 91 37 L 92 52 Z', '#f4f4f4')
      + p.path('M 55 46 H 93 V 52 H 55 Z', '#1f3b73')
      + p.path('M 56 52 Q 74 58 93 52 L 104 58 Q 76 65 56 58 Z', '#14213d')
      + p.path(ellipse(74, 41, 5.5, 5.5), '#f2b705')
      + stroke('M 74 37 V 45 M 71 40 H 77 M 70 43 Q 74 47 78 43', '#1b2a35', 1.1),
  },
  {
    id: 'lure-hat',
    name: 'Lucky lure hat',
    draw: (p) => {
      const c = '#4f7a4a';
      const lure = (x, y, color, flip = 1) => p.path(ellipse(x, y, 5, 2.8), color) + p.path(poly([x - 5 * flip, y], [x - 9 * flip, y - 3], [x - 9 * flip, y + 3]), color) + dot(x + 2.4 * flip, y - 0.6, 0.9, '#1b2a35');
      return p.path('M 57 53 Q 58 33 74 32 Q 90 33 91 53 Z', c)
        + p.path('M 57.5 46 Q 74 52 90.5 46 L 91 53 Q 74 58 57 53 Z', dark(c, 0.3))
        + p.path(ellipse(74, 54, 26, 5.5), c)
        + lure(66, 41, '#ff6b4a') + lure(82, 43, '#ffe14d') + lure(72, 36, '#2ee6c5', -1)
        + p.path(poly([84, 33], [96, 22], [92, 36]), '#d9302a');
    },
  },
  {
    id: 'rubber-duck',
    name: 'Rubber duck',
    draw: (p) =>
      p.path(ellipse(72, 42, 16, 10), '#ffe14d')
      + p.path('M 56 38 Q 50 30 56 28 Q 62 34 62 40 Z', '#ffe14d')
      + p.path(ellipse(83, 31, 8, 8), '#ffe14d')
      + p.path(poly([89, 30], [100, 32], [89, 35]), '#ff8a3d')
      + dot(85, 29, 1.5, '#1b2a35')
      + stroke('M 66 42 Q 72 48 80 42', dark('#ffe14d', 0.35), 1.6),
  },
  {
    id: 'viking',
    name: 'Viking helmet',
    draw: (p) => {
      const horn = (s) => p.path(`M ${s(58)} 46 Q ${s(40)} 44 ${s(38)} 24 Q ${s(46)} 36 ${s(61)} 38 Z`, '#f0e6c8');
      return horn((x) => x) + horn(mirror)
        + p.path('M 57 54 Q 56 31 74 31 Q 92 31 91 54 Z', '#9aa7b2')
        + p.path('M 56 49 H 92 V 55 H 56 Z', '#f2b705')
        + p.path('M 72 31 H 76 V 49 H 72 Z', dark('#9aa7b2', 0.2))
        + dot(63, 52, 1.5, '#7a5a0a') + dot(74, 52, 1.5, '#7a5a0a') + dot(85, 52, 1.5, '#7a5a0a');
    },
  },
  {
    id: 'wizard',
    name: 'Wizard hat',
    draw: (p) => {
      const cone = 'M 56 54 Q 66 30 71 18 Q 73 8 91 8 Q 82 14 82 24 Q 90 40 93 54 Z';
      return p.path(ellipse(74, 55, 31, 6), '#3d2d86')
        + patterned(p, cone, '#5b3fb3', [[72, 42, 4.5], [82, 31, 3.5], [66, 30, 3]].map(([x, y, r]) => `<path d="${star(x, y, r)}" fill="#ffe14d"/>`).join(''))
        + p.path('M 56 49 Q 74 55 93 49 L 93 54 Q 74 59 56 54 Z', '#f2b705');
    },
  },
  {
    id: 'pirate',
    name: 'Pirate hat',
    draw: (p) =>
      p.path('M 36 54 Q 46 34 74 32 Q 102 34 112 54 Q 92 44 74 46 Q 56 44 36 54 Z', '#2a2a33')
      + stroke('M 38 53 Q 48 36 74 34 Q 100 36 110 53', '#f2b705', 1.8)
      + p.path(ellipse(74, 41, 5, 4.6), '#f4f4f4')
      + dot(72.4, 40.6, 1, '#1b2a35') + dot(75.8, 40.6, 1, '#1b2a35')
      + stroke('M 66 47 L 82 36 M 82 47 L 66 36', '#f4f4f4', 1.6),
  },
  {
    id: 'fish-hat',
    name: 'Fish hat',
    draw: (p) =>
      p.path(poly([60, 36], [44, 22], [46, 50]), '#e8641c')
      + p.path(poly([66, 26], [76, 11], [86, 26]), '#e8641c')
      + p.path(ellipse(76, 38, 25, 13), '#ff8a3d')
      + stroke('M 70 26 Q 75 38 70 50 M 80 26 Q 85 38 80 50', '#ffffff', 2.4)
      + `<ellipse cx="90" cy="35" rx="4.6" ry="5" fill="#fff"/>` + dot(91, 35.4, 2.4, '#1b2a35') + dot(92, 34, 0.9, '#fff')
      + stroke('M 92 44 Q 96 46 99 43', '#1b2a35', 1.4),
  },
];

// ---------- coats ----------
// `draw` paints the torso (and anything behind or on it); `sleeve` is the color of the arm.

const TORSO = 'M 48 100 Q 48 91 58 91 H 90 Q 100 91 100 100 L 104 152 Q 74 158 44 152 Z';
const collar = (p, color) => p.path('M 63 91 L 74 103 L 85 91 Z', light(color, 0.28));

const coats = [
  {
    id: 'jacket',
    name: 'Fishing jacket',
    sleeve: '#d55e00',
    draw: (p) => {
      const c = '#d55e00';
      return p.path(TORSO, c) + p.path('M 45.5 132 H 102.5 V 139 H 45.5 Z', dark(c, 0.25)) + collar(p, c)
        + [112, 124, 145].map((y) => dot(74, y, 2, dark(c, 0.45))).join('');
    },
  },
  {
    id: 'hoodie',
    name: 'Hoodie',
    sleeve: '#2d6a9f',
    draw: (p) => {
      const c = '#2d6a9f';
      return p.path(ellipse(74, 93, 21, 8), dark(c, 0.2)) + p.path(TORSO, c)
        + p.path('M 56 128 H 92 L 97 147 H 51 Z', dark(c, 0.15))
        + p.path('M 64 91 Q 74 108 84 91 Q 74 98 64 91 Z', dark(c, 0.3))
        + stroke('M 68 100 V 114 M 80 100 V 114', '#f4f4f4', 1.8) + dot(68, 115, 1.8, '#f4f4f4') + dot(80, 115, 1.8, '#f4f4f4');
    },
  },
  {
    id: 'striped-tee',
    name: 'Striped tee',
    sleeve: '#f4f4f4',
    draw: (p) => {
      const bands = [95, 107, 119, 131, 143].map((y) => `<rect x="40" y="${y}" width="70" height="6" fill="#2d6a9f"/>`).join('');
      return patterned(p, TORSO, '#f4f4f4', bands) + collar(p, '#f4f4f4');
    },
  },
  {
    id: 'life-vest',
    name: 'Life vest',
    sleeve: '#e8e8f0',
    draw: (p) => {
      const c = '#ff7a1a';
      return p.path(TORSO, '#e8e8f0')
        + p.path('M 50 99 Q 50 91 58 91 L 64 91 L 66 104 L 64 148 L 47 148 Z', c)
        + p.path('M 98 99 Q 98 91 90 91 L 84 91 L 82 104 L 84 148 L 101 148 Z', c)
        + p.path('M 52 118 H 96 V 126 H 52 Z', '#ffe14d')
        + p.path('M 44 132 H 104 V 139 H 44 Z', dark(c, 0.25))
        + p.path('M 70 131 H 78 V 140 H 70 Z', '#1b2a35')
        + stroke('M 58 96 L 56 146 M 90 96 L 92 146', '#fff5b0', 1.6, 'opacity=".7"');
    },
  },
  {
    id: 'raincoat',
    name: 'Raincoat',
    sleeve: '#f4c20d',
    draw: (p) => {
      const c = '#f4c20d';
      return p.path(TORSO, c)
        + p.path('M 56 125 H 70 L 70 142 H 53 Z', dark(c, 0.12)) + p.path('M 78 125 H 92 L 95 142 H 78 Z', dark(c, 0.12))
        + p.path('M 46 112 H 102 V 117 H 46 Z', '#f4f4f4')
        + p.path('M 60 91 L 74 108 L 88 91 L 84 89 L 74 97 L 64 89 Z', dark(c, 0.25))
        + [100, 124, 140].map((y) => dot(74, y, 2.3, '#1b2a35')).join('');
    },
  },
  {
    id: 'tackle-vest',
    name: 'Tackle vest',
    sleeve: '#f4f4f4',
    draw: (p) => {
      const v = '#c9b37a';
      return p.path(TORSO, '#f4f4f4')
        + p.path('M 49 100 Q 49 91 58 91 L 66 91 L 69 148 L 45 150 Z', v)
        + p.path('M 99 100 Q 99 91 90 91 L 82 91 L 79 148 L 103 150 Z', v)
        + p.path('M 51 118 H 66 V 131 H 50 Z', dark(v, 0.2)) + p.path('M 82 118 H 97 V 131 H 98 Z', dark(v, 0.2))
        + p.path('M 49 134 H 66 V 147 H 47 Z', dark(v, 0.2)) + p.path('M 82 134 H 100 V 147 H 82 Z', dark(v, 0.2))
        + p.path(ellipse(58, 122, 3.4, 1.8), '#ff6b4a') + stroke('M 58 120 V 112', '#e8f4f8', 1.2)
        + dot(57, 140, 1.8, '#1b2a35') + dot(90, 140, 1.8, '#1b2a35');
    },
  },
  {
    id: 'fish-sweater',
    name: 'Fish sweater',
    sleeve: '#3a6fd0',
    draw: (p) => {
      const c = '#3a6fd0';
      let fishes = '';
      for (let r = 0; r < 4; r++) {
        for (let q = 0; q < 4; q++) {
          const x = 44 + q * 17 + (r % 2) * 8;
          const y = 100 + r * 13;
          fishes += `<ellipse cx="${x}" cy="${y}" rx="5" ry="3" fill="#f4f4f4"/><path d="${poly([x - 4, y], [x - 8, y - 3], [x - 8, y + 3])}" fill="#f4f4f4"/>`;
        }
      }
      return patterned(p, TORSO, c, fishes)
        + p.path('M 44.5 146 H 103.5 V 154 Q 74 160 44.5 154 Z', dark(c, 0.3))
        + p.path('M 63 91 Q 74 101 85 91 L 82 89 Q 74 95 66 89 Z', dark(c, 0.3));
    },
  },
  {
    id: 'overalls',
    name: 'Overalls',
    sleeve: '#ffd84d',
    draw: (p) => {
      const d = '#3d6fb0';
      return p.path(TORSO, '#ffd84d')
        + p.path('M 45 126 H 103 L 104 152 Q 74 158 44 152 Z', d)
        + p.path('M 60 106 H 88 V 128 H 60 Z', d)
        + p.path('M 59 91 L 63 91 L 65 108 L 60 108 Z', d) + p.path('M 89 91 L 85 91 L 83 108 L 88 108 Z', d)
        + p.path('M 64 114 H 84 V 124 H 64 Z', dark(d, 0.18))
        + dot(62, 106, 2.2, '#ffe14d') + dot(86, 106, 2.2, '#ffe14d');
    },
  },
  {
    id: 'aloha',
    name: 'Aloha shirt',
    sleeve: '#1fb5a3',
    draw: (p) => {
      const flower = (x, y, color) => [0, 1, 2, 3, 4].map((i) => dot(x + 4.4 * Math.cos((i * Math.PI * 2) / 5), y + 4.4 * Math.sin((i * Math.PI * 2) / 5), 3, color)).join('') + dot(x, y, 2.2, '#ffe14d');
      const flowers = flower(56, 108, '#ff7ab8') + flower(86, 118, '#ffffff') + flower(62, 134, '#ffb347') + flower(88, 144, '#ff7ab8') + flower(74, 100, '#ffffff') + flower(52, 146, '#ffffff');
      return patterned(p, TORSO, '#1fb5a3', flowers) + p.path('M 63 91 L 74 108 L 85 91 L 80 89 L 74 98 L 68 89 Z', '#f4f4f4');
    },
  },
  {
    id: 'captain-coat',
    name: "Captain's coat",
    sleeve: '#1f3b73',
    draw: (p) => {
      const c = '#1f3b73';
      return p.path(TORSO, c)
        + p.path('M 63 91 L 74 125 L 85 91 L 80 89 L 74 100 L 68 89 Z', '#f4f4f4')
        + p.path('M 49 94 H 62 V 101 H 49 Z', '#f2b705') + p.path('M 86 94 H 99 V 101 H 86 Z', '#f2b705')
        + [108, 118, 128, 138].map((y) => dot(66, y, 2.2, '#f2b705') + dot(82, y, 2.2, '#f2b705')).join('')
        + p.path('M 45 146 H 103 V 152 H 45 Z', dark(c, 0.25));
    },
  },
  {
    id: 'pirate-coat',
    name: 'Pirate coat',
    sleeve: '#a02828',
    draw: (p) => {
      const c = '#a02828';
      return p.path(TORSO, c)
        + p.path('M 62 91 L 70 99 L 74 93 L 78 101 L 82 91 L 86 91 L 74 120 L 62 91 Z', '#f4f4f4')
        + p.path('M 72 105 H 76 L 80 152 H 68 Z', '#1b0b3a')
        + stroke('M 62 92 L 71 150 M 86 92 L 77 150', '#f2b705', 2)
        + p.path('M 44 130 H 104 V 138 H 44 Z', '#2a2a33') + p.path('M 68 129 H 80 V 139 H 68 Z', '#f2b705')
        + p.path('M 50 94 H 62 V 99 H 50 Z', '#f2b705');
    },
  },
  {
    id: 'super-cape',
    name: 'Super cape',
    sleeve: '#2b5fd9',
    draw: (p) => {
      const suit = '#2b5fd9';
      return p.path('M 52 93 Q 18 118 20 170 Q 46 164 54 150 Z', '#d9302a')
        + p.path(TORSO, suit)
        + p.path('M 46 131 H 104 V 139 H 46 Z', '#ffe14d') + p.path('M 69 130 H 79 V 140 H 69 Z', '#f2b705')
        + p.path('M 60 106 Q 74 98 88 106 Q 88 124 74 128 Q 60 124 60 106 Z', '#ffe14d')
        + `<path d="${star(74, 113, 8.5, 3.8)}" fill="#d9302a" stroke="#1b2a35" stroke-width="1.2" stroke-linejoin="round"/>`
        + p.path('M 56 91 Q 74 101 92 91 L 92 95 Q 74 105 56 95 Z', '#d9302a');
    },
  },
  {
    id: 'wizard-robe',
    name: 'Wizard robe',
    sleeve: '#4b3fa8',
    draw: (p) => {
      const c = '#4b3fa8';
      const stars = [[58, 108, 4.4], [88, 116, 3.8], [66, 130, 3.6], [84, 140, 4.6], [54, 146, 3.2], [74, 100, 3]].map(([x, y, r]) => `<path d="${star(x, y, r)}" fill="#ffe14d"/>`).join('');
      return patterned(p, TORSO, c, stars)
        + p.path('M 44 138 Q 74 145 104 138 L 104 142 Q 74 149 44 142 Z', '#f2b705')
        + p.path('M 62 91 Q 74 104 86 91 L 83 89 Q 74 96 65 89 Z', '#f2b705')
        + stroke('M 72 138 Q 70 150 66 156', '#f2b705', 2.2);
    },
  },
  {
    id: 'shark-suit',
    name: 'Shark suit',
    sleeve: '#7b8fa3',
    draw: (p) => {
      const c = '#7b8fa3';
      return p.path(poly([52, 98], [38, 66], [60, 92]), dark(c, 0.15))
        + p.path(TORSO, c)
        + p.path('M 63 101 Q 74 97 85 101 L 88 150 Q 74 155 60 150 Z', '#f0f4f8')
        + stroke('M 52 118 q 3 4 0 8 M 56 116 q 3 4 0 8 M 60 114 q 3 4 0 8', dark(c, 0.4), 1.5)
        + p.path('M 61 91 L 65 100 L 69 91 L 73 100 L 77 91 L 81 100 L 85 91 Z', '#ffffff');
    },
  },
  {
    id: 'mermaid-scales',
    name: 'Mermaid scales',
    sleeve: '#1fc7c0',
    draw: (p) => {
      let scales = '';
      for (let r = 0; r < 8; r++) {
        for (let q = 0; q < 6; q++) {
          const x = 42 + q * 11 + (r % 2) * 5.5;
          const y = 92 + r * 8;
          scales += `<path d="M ${x - 5.5} ${y} Q ${x} ${y + 9} ${x + 5.5} ${y}" fill="${r % 2 ? '#7be8e0' : '#1aa8c8'}" stroke="#0f6f8f" stroke-width="1"/>`;
        }
      }
      const shell = 'M 74 126 L 62 112 Q 74 100 86 112 Z';
      return patterned(p, TORSO, '#1fc7c0', scales)
        + p.path(shell, '#ff9ec4') + stroke('M 74 126 L 68 108 M 74 126 L 74 105 M 74 126 L 80 108', '#c24a7e', 1.2)
        + `<path d="${star(54, 100, 3.6)}" fill="#fff" opacity=".9"/>` + `<path d="${star(96, 142, 3)}" fill="#fff" opacity=".9"/>`
        + p.path('M 44 146 Q 74 156 104 146 L 104 152 Q 74 158 44 152 Z', '#8f6fe0');
    },
  },
];

// ---------- boots (with pants) ----------

const legs = (p, color) => p.path(capsule(60, 138, 59, 174, 7), color) + p.path(capsule(84, 138, 84, 174, 7), color);
const SHOE_A = 'M 51 170 H 67 V 180 Q 77 181 78 186 H 51 Z';
const SHOE_B = 'M 76 170 H 92 V 180 Q 102 181 103 186 H 76 Z';
const shoes = (p, color) => p.path(SHOE_A, color) + p.path(SHOE_B, color);
const TALL_A = 'M 50 154 H 68 V 180 Q 78 181 79 186 H 50 Z';
const TALL_B = 'M 75 154 H 93 V 180 Q 103 181 104 186 H 75 Z';
/** Horizontal color bands across a pair of legs, clipped to both. */
const legBands = (p, shapes, base, bands) => shapes.map((d) => patterned(p, d, base, bands)).join('');

const boots = [
  { id: 'brown-boots', name: 'Brown boots', draw: (p) => legs(p, '#34495e') + shoes(p, '#4a3a2a') },
  {
    id: 'sneakers',
    name: 'Sneakers',
    draw: (p) =>
      legs(p, '#4a6fa5') + shoes(p, '#f4f4f4')
      + p.path('M 51 182 H 78 V 186 H 51 Z', '#d9302a') + p.path('M 76 182 H 103 V 186 H 76 Z', '#d9302a')
      + stroke('M 58 173 L 64 178 M 83 173 L 89 178', '#d9302a', 1.6),
  },
  {
    id: 'yellow-boots',
    name: 'Yellow boots',
    draw: (p) => legs(p, '#5a6a7a') + p.path(TALL_A, '#f4c20d') + p.path(TALL_B, '#f4c20d') + stroke('M 50 160 H 68 M 75 160 H 93', dark('#f4c20d', 0.3), 1.6),
  },
  {
    id: 'sandals',
    name: 'Shorts & sandals',
    draw: (p, c) =>
      p.path(capsule(60, 156, 59, 176, 5.2), c.skin) + p.path(capsule(84, 156, 84, 176, 5.2), c.skin)
      + p.path(capsule(60, 138, 59, 152, 8.4), '#e8c36f') + p.path(capsule(84, 138, 84, 152, 8.4), '#e8c36f')
      + p.path('M 52 181 H 78 V 186 H 52 Z', '#8a5a2b') + p.path('M 76 181 H 102 V 186 H 76 Z', '#8a5a2b')
      + stroke('M 56 181 L 64 176 L 70 181 M 80 181 L 88 176 L 94 181', '#d9302a', 2),
  },
  {
    id: 'red-rain-boots',
    name: 'Red rain boots',
    draw: (p) => legs(p, '#4a5568') + p.path(TALL_A, '#d9302a') + p.path(TALL_B, '#d9302a') + p.path('M 50 154 H 68 V 160 H 50 Z', '#f4f4f4') + p.path('M 75 154 H 93 V 160 H 75 Z', '#f4f4f4'),
  },
  {
    id: 'waders',
    name: 'Waders',
    draw: (p) =>
      p.path(capsule(60, 134, 59, 174, 8.6), '#4f7a4a') + p.path(capsule(84, 134, 84, 174, 8.6), '#4f7a4a')
      + dot(60, 156, 3.2, dark('#4f7a4a', 0.25)) + dot(84, 156, 3.2, dark('#4f7a4a', 0.25))
      + stroke('M 52 142 Q 60 146 68 142 M 76 142 Q 84 146 92 142', dark('#4f7a4a', 0.4), 1.4)
      + shoes(p, '#2a2a2a'),
  },
  {
    id: 'camo',
    name: 'Camo & combat boots',
    draw: (p) => {
      const blotch = (x, y, rx, ry, color) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"/>`;
      const camo = [[56, 144, 6, 4, '#4a5a2a'], [64, 152, 5, 6, '#2f3a1c'], [58, 164, 6, 4, '#8a8a4a'], [82, 142, 6, 5, '#2f3a1c'], [88, 156, 6, 4, '#4a5a2a'], [82, 168, 5, 5, '#8a8a4a'], [66, 168, 4, 4, '#2f3a1c']].map((b) => blotch(...b)).join('');
      return legBands(p, [capsule(60, 138, 59, 174, 7), capsule(84, 138, 84, 174, 7)], '#6b7a3a', camo) + shoes(p, '#2a2a2a')
        + p.path('M 51 182 H 78 V 186 H 51 Z', '#555555') + p.path('M 76 182 H 103 V 186 H 76 Z', '#555555');
    },
  },
  {
    id: 'flippers',
    name: 'Flippers',
    draw: (p) =>
      legs(p, '#1b6f8a')
      + p.path('M 52 172 H 68 L 112 185 Q 120 187 110 188 H 50 Z', '#ff8a3d')
      + p.path('M 77 172 H 93 L 137 185 Q 145 187 135 188 H 75 Z', '#ff8a3d')
      + stroke('M 74 180 L 110 186 M 99 180 L 135 186', dark('#ff8a3d', 0.3), 1.4),
  },
  {
    id: 'hiking-boots',
    name: 'Hiking boots',
    draw: (p) =>
      legs(p, '#7a8a4a')
      + [[52, 148], [78, 148]].map(([x, y]) => p.path(`M ${x} ${y} H ${x + 14} V ${y + 12} H ${x} Z`, dark('#7a8a4a', 0.2))).join('')
      + p.path('M 51 168 H 67 V 180 Q 77 181 78 186 H 51 Z', '#a8743a') + p.path('M 76 168 H 92 V 180 Q 102 181 103 186 H 76 Z', '#a8743a')
      + p.path('M 51 182 H 78 V 187 H 51 Z', '#2a2a2a') + p.path('M 76 182 H 103 V 187 H 76 Z', '#2a2a2a')
      + stroke('M 55 172 H 65 M 55 176 H 65 M 80 172 H 90 M 80 176 H 90', '#d9302a', 1.4),
  },
  {
    id: 'pirate-pants',
    name: 'Pirate pants',
    draw: (p) => {
      const bands = [136, 146, 156, 166].map((y) => `<rect x="40" y="${y}" width="70" height="5" fill="#f4f4f4"/>`).join('');
      return legBands(p, [capsule(60, 138, 59, 174, 7), capsule(84, 138, 84, 174, 7)], '#a02828', bands)
        + shoes(p, '#2a2a33')
        + p.path('M 61 172 H 69 V 179 H 61 Z', '#f2b705') + p.path('M 86 172 H 94 V 179 H 86 Z', '#f2b705');
    },
  },
  {
    id: 'cowboy-boots',
    name: 'Cowboy boots',
    draw: (p) =>
      legs(p, '#3a5f9a')
      + p.path('M 50 156 H 68 V 178 Q 80 178 84 186 H 50 Z', '#b5651d') + p.path('M 75 156 H 93 V 178 Q 105 178 109 186 H 75 Z', '#b5651d')
      + `<path d="${star(59, 166, 3.4)}" fill="#f4e4b0"/><path d="${star(84, 166, 3.4)}" fill="#f4e4b0"/>`
      + p.path(ellipse(48, 182, 3.4, 3.4), '#f2b705') + p.path(ellipse(73, 182, 3.4, 3.4), '#f2b705'),
  },
  {
    id: 'bunny-slippers',
    name: 'Bunny slippers',
    draw: (p) => {
      const slipper = (x) =>
        p.path(`M ${x} 172 H ${x + 18} V 181 Q ${x + 30} 181 ${x + 32} 187 H ${x} Z`, '#ffe3f0')
        + p.path(`M ${x + 15} 176 Q ${x + 3} 156 ${x + 19} 153 Q ${x + 38} 156 ${x + 28} 178 Z`, '#ffe3f0')
        + p.path(`M ${x + 19} 172 Q ${x + 12} 160 ${x + 20} 158 Q ${x + 29} 160 ${x + 25} 173 Z`, '#ff9ec4')
        + dot(x + 29, 182, 2.4, '#ff3d81');
      return legs(p, '#8ec5ff') + slipper(48) + slipper(73);
    },
  },
  {
    id: 'rainbow-sneakers',
    name: 'Rainbow sneakers',
    draw: (p) => {
      const stripes = ['#ff3d3d', '#ff9f1c', '#ffe14d', '#2ee6a0', '#3fa9f5', '#9b6bff'].map((c, i) => `<rect x="40" y="${170 + i * 3}" width="80" height="3" fill="${c}"/>`).join('');
      return legs(p, '#2a2a33') + [SHOE_A, SHOE_B].map((d) => patterned(p, d, '#f4f4f4', stripes)).join('')
        + dot(58, 174, 1.6, '#1b2a35') + dot(83, 174, 1.6, '#1b2a35');
    },
  },
  {
    id: 'knight-armor',
    name: 'Knight armor',
    draw: (p) => {
      const m = '#b9c4cf';
      return legs(p, m)
        + p.path(ellipse(60, 150, 8, 7), dark(m, 0.1)) + p.path(ellipse(84, 150, 8, 7), dark(m, 0.1))
        + stroke('M 53 162 H 66 M 78 162 H 91', dark(m, 0.4), 1.6)
        + shoes(p, '#8d9aa6')
        + p.path('M 51 182 H 78 V 186 H 51 Z', '#f2b705') + p.path('M 76 182 H 103 V 186 H 76 Z', '#f2b705')
        + dot(58, 175, 1.5, '#4a5560') + dot(83, 175, 1.5, '#4a5560');
    },
  },
  {
    id: 'rocket-boots',
    name: 'Rocket boots',
    draw: (p) => {
      const flame = (x) => p.path(`M ${x} 172 Q ${x - 16} 174 ${x - 24} 168 Q ${x - 18} 176 ${x - 28} 180 Q ${x - 16} 180 ${x - 12} 186 Q ${x - 6} 182 ${x} 184 Z`, '#ffb347') + p.path(`M ${x} 176 Q ${x - 10} 178 ${x - 15} 176 Q ${x - 10} 182 ${x} 183 Z`, '#ffe14d');
      return flame(52) + flame(77)
        + legs(p, '#2b2f3a') + stroke('M 60 140 V 170 M 84 140 V 170', '#f2b705', 2)
        + p.path(TALL_A, '#d9302a') + p.path(TALL_B, '#d9302a')
        + p.path('M 78 180 Q 90 182 90 186 H 78 Z', '#f4f4f4') + p.path('M 103 180 Q 115 182 115 186 H 103 Z', '#f4f4f4')
        + p.path(poly([50, 170], [42, 182], [50, 184]), '#f4f4f4') + p.path(poly([75, 170], [67, 182], [75, 184]), '#f4f4f4')
        + p.path('M 50 160 H 68 V 164 H 50 Z', '#f4f4f4') + p.path('M 75 160 H 93 V 164 H 75 Z', '#f4f4f4');
    },
  },
];

// ---------- fishing poles ----------
// `draw` paints the rod from the hand (112, 121) to the tip (182, 44), where the line is tied.
// `reel` (optional) is drawn over the hand, so it appears in front of it.

const P0 = [112, 121];
const P1 = [182, 44];
/** A point at fraction t along the rod, pushed `off` sideways (positive is down and to the right). */
const along = (t, off = 0) => [P0[0] + (P1[0] - P0[0]) * t + 0.74 * off, P0[1] + (P1[1] - P0[1]) * t + 0.672 * off];
const pt = (t, off = 0) => along(t, off).map(n).join(' ');
const R = 3; // rod radius: thick enough that the color shows inside the outline
const INK = '#1b2a35';
/** A small shape with a thin outline, so little ornaments keep their color (the full outline would swallow them). */
const tiny = (d, color, w = 1.5) => `<path d="${d}" fill="${color}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const UP = -138; // the angle (degrees) that points up and to the left, away from the rod
const DOWN = 42; // and the opposite way
const band = (t0, t1, color) => `<path d="${poly(along(t0, -9), along(t1, -9), along(t1, 9), along(t0, 9))}" fill="${color}"/>`;
const ring = (t, color, thick = 2.2) => stroke(`M ${pt(t, -9)} L ${pt(t, 9)}`, color, thick);
/** Slanted bands winding around the rod, like a wrapped grip or a spiral. */
const spiral = (t0, t1, color, turns = 8) => {
  let out = '';
  const d = (t1 - t0) / turns;
  for (let i = 0; i < turns; i++) {
    const a = t0 + i * d;
    out += `<path d="${poly(along(a, -9), along(a + d * 0.4, -9), along(a + d * 0.8, 9), along(a + d * 0.4, 9))}" fill="${color}"/>`;
  }
  return out;
};
/** A rod with details (bands, rings) clipped to it and the outline on top. */
const rodWith = (p, color, r = R, inner = '') => patterned(p, capsule(...P0, ...P1, r), color, inner);
/** Line guides: little rings along the rod that the line runs through. */
const guides = (ts, color = '#d7dde3') => ts.map((t) => {
  const [x, y] = along(t, 5);
  return `<circle cx="${n(x)}" cy="${n(y)}" r="2.3" fill="${color}" stroke="${INK}" stroke-width="1.3"/><circle cx="${n(x)}" cy="${n(y)}" r="0.9" fill="${INK}"/>`;
}).join('');
/** A glow around the whole rod, drawn behind it. */
const aura = (color, w1 = 9, w2 = 6) => `<path d="${capsule(...P0, ...P1, w1)}" fill="${color}" opacity=".2"/><path d="${capsule(...P0, ...P1, w2)}" fill="${color}" opacity=".35"/>`;
const sparkle = (x, y, r, color = '#ffffff') => `<path d="${star(x, y, r, r * 0.3)}" fill="${color}"/>`;
const orb = (p, x, y, r, color) => tiny(ellipse(x, y, r, r), color) + `<circle cx="${n(x - r * 0.35)}" cy="${n(y - r * 0.4)}" r="${n(r * 0.3)}" fill="#fff" opacity=".8"/>`;
const gemStone = (p, x, y, r, color) => tiny(poly([x, y - r], [x + r, y], [x, y + r], [x - r, y]), color, 1.2) + `<path d="M ${n(x - r * 0.4)} ${n(y - r * 0.1)} L ${n(x)} ${n(y - r * 0.6)}" stroke="#fff" stroke-width="1" opacity=".8" stroke-linecap="round"/>`;
/** A fan of feathers (a wing) growing from (x, y) toward `deg`. */
const wing = (p, x, y, deg, color, tipColor = color, feathers = 4, length = 26) => {
  let out = '';
  for (let k = feathers - 1; k >= 0; k--) {
    const spread = (deg > -90 ? -1 : 1) * k * 17;
    const L = length - k * 3.4;
    out += `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(deg + spread)})">${tiny(`M 0 0 Q ${n(L * 0.45)} -8 ${n(L)} 0 Q ${n(L * 0.45)} 8 0 0 Z`, k === 0 ? tipColor : color, 1.4)}</g>`;
  }
  return out;
};
const crescent = (p, x, y, r, color) => `<g transform="translate(${n(x)} ${n(y)})">${tiny(`M 0 ${-r} A ${r} ${r} 0 1 0 0 ${r} A ${n(r * 0.72)} ${n(r * 0.72)} 0 1 1 0 ${-r} Z`, color, 1.4)}</g>`;
const leaf = (p, x, y, deg, len, color) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${deg})">${tiny(`M 0 0 Q ${n(len * 0.5)} ${-len * 0.32} ${len} 0 Q ${n(len * 0.5)} ${n(len * 0.32)} 0 0 Z`, color)}</g>`;
const reelDefault = (p) => p.path(ellipse(108, 124, 4.5, 4.5), '#b0b8bf');
const reelColor = (color) => (p) => p.path(ellipse(108, 124, 4.5, 4.5), color);
const reelBig = (p, color, crank = '#1b2a35') => p.path(ellipse(106, 128, 7.5, 7.5), color) + dot(106, 128, 2.4, dark(color, 0.35)) + stroke('M 112 131 L 118 136', crank, 2.4) + dot(118.5, 136.5, 2, crank);
const striped = (p, colors, count, extra = '') => {
  let bands = '';
  for (let i = 0; i < count; i++) bands += band(i / count, (i + 1) / count + 0.002, colors[i % colors.length]);
  return rodWith(p, colors[0], R, bands + extra);
};
const grip = (color, t1 = 0.2) => band(0, t1, color) + ring(t1, dark(color, 0.35), 1.4);

const poles = [
  // --- free starters: plain and honest ---
  { id: 'wood', name: 'Wooden rod', draw: (p) => rodWith(p, '#8a5a2b', R, grip('#c99a4b')), reel: reelDefault },
  { id: 'bamboo', name: 'Bamboo pole', draw: (p) => rodWith(p, '#d9b552', R, [0.3, 0.55, 0.8].map((t) => ring(t, '#7a5a1a', 1.8)).join('')), reel: reelDefault },
  { id: 'graphite', name: 'Graphite rod', draw: (p) => rodWith(p, '#5a5a66', R, grip('#2a2a33') + stroke(`M ${pt(0.25, -1)} L ${pt(0.95, -1)}`, '#a8a8b6', 1)) + guides([0.45, 0.7, 0.92]), reel: reelDefault },

  // --- first unlocks: guides, grips, small touches ---
  {
    id: 'green-rod',
    name: 'Green rod',
    draw: (p) => rodWith(p, '#2f9f5f', R, grip('#8a5a2b') + spiral(0.2, 0.98, '#25804a', 10) + [0.5, 0.88].map((t) => ring(t, '#f4f4f4', 2)).join('')) + guides([0.4, 0.62, 0.84], '#f4f4f4'),
    reel: reelDefault,
  },
  {
    id: 'red-gold',
    name: 'Red & gold rod',
    draw: (p) =>
      rodWith(p, '#d9302a', R, grip('#f2b705', 0.18) + band(0.93, 1, '#f2b705') + [0.35, 0.6, 0.8].map((t) => ring(t, '#f2b705', 2.6)).join(''))
      + guides([0.3, 0.5, 0.7, 0.88], '#f2b705') + p.path(ellipse(...along(0.0), 4.2, 4.2), '#f2b705'),
    reel: reelColor('#f2b705'),
  },
  {
    id: 'candy-cane',
    name: 'Candy cane',
    draw: (p) => {
      const [bx, by] = along(0.26, 0);
      const loop = (deg) => `<g transform="translate(${n(bx)} ${n(by)}) rotate(${deg})">${tiny('M 0 0 Q 8 -9 15 -4 Q 16 4 8 5 Q 3 3 0 0 Z', '#d9302a')}</g>`;
      return striped(p, ['#ffffff', '#d9302a'], 14) + guides([0.5, 0.7, 0.9], '#d9302a') + loop(-150) + loop(-30) + loop(20) + tiny(ellipse(bx, by, 3, 3), '#f2b705')
        + leaf(p, ...along(0.3, 4), 60, 10, '#2f9f5f') + dot(...along(0.31, 6), 1.8, '#d9302a');
    },
    reel: reelDefault,
  },
  {
    id: 'telescoping',
    name: 'Telescoping rod',
    draw: (p) =>
      [[0, 0.3, 4.6], [0.28, 0.58, 3.9], [0.56, 0.82, 3.2], [0.8, 1, 2.5]].map(([a, b, r], i) => p.path(capsule(...along(a), ...along(b), r), i % 2 ? '#c8d0d8' : '#9aa7b2')).join('')
      + [0.3, 0.58, 0.82].map((t) => p.path(capsule(...along(t - 0.025), ...along(t + 0.025), 4.4 - t * 2), '#f2b705')).join('')
      + [0.3, 0.58, 0.82].map((t) => dot(...along(t, 0), 1.2, INK)).join('')
      + guides([0.2, 0.45, 0.7, 0.92]) + band(0, 0.12, '#2a2a33').replace('<path', '<path opacity="0"'),
    reel: reelDefault,
  },

  // --- mid tier: real ornament begins ---
  {
    id: 'pro-reel',
    name: 'Pro reel rod',
    draw: (p) =>
      rodWith(p, '#3a3a46', 3.4, grip('#ff7a1a', 0.28) + spiral(0.28, 0.98, '#2a2a33', 12) + ring(0.45, '#ff7a1a', 1.8) + ring(0.7, '#ff7a1a', 1.8) + band(0.94, 1, '#ff7a1a'))
      + guides([0.36, 0.52, 0.66, 0.78, 0.9], '#ff7a1a') + dot(...along(0.0), 4.4, '#ff7a1a'),
    reel: (p) => reelBig(p, '#ff7a1a') + stroke('M 101 124 q 5 -3 10 0', '#fff', 1.2, 'opacity=".8"'),
  },
  {
    id: 'carrot',
    name: 'Carrot rod',
    draw: (p) => {
      const body = poly(along(0, -6), along(1, -2.6), along(1, 2.6), along(0, 6));
      const [lx, ly] = along(0.02, 0);
      const leaves = [-160, -125, -95, 175, 140].map((a, i) => leaf(p, lx, ly, a, 20 - (i % 2) * 5, i % 2 ? '#2f9f5f' : '#3fbf5a')).join('');
      const [tx, ty] = P1;
      const sprout = leaf(p, tx, ty, -100, 8, '#3fbf5a') + leaf(p, tx, ty, -60, 8, '#2f9f5f');
      return leaves + patterned(p, body, '#ff8a1c', [0.15, 0.3, 0.45, 0.62, 0.8].map((t) => ring(t, dark('#ff8a1c', 0.3), 1.3)).join('') + spiral(0.2, 0.9, '#ffa64d', 5)) + sprout + guides([0.5, 0.75], '#3fbf5a');
    },
    reel: () => '',
  },
  {
    id: 'rainbow',
    name: 'Rainbow rod',
    draw: (p) => {
      const cloud = (x, y) => [[0, 0, 5.5], [-6, 2, 4.5], [6, 2, 4.5], [0, 4, 4]].map(([dx, dy, r]) => tiny(ellipse(x + dx, y + dy, r, r), '#ffffff', 1.2)).join('');
      return striped(p, ['#ff3d3d', '#ff9f1c', '#ffe14d', '#2ee6a0', '#3fa9f5', '#9b6bff'], 12) + guides([0.4, 0.58, 0.76, 0.92], '#ffffff')
        + cloud(...along(0.12, 9)) + cloud(...along(0.98, -6)) + sparkle(...along(0.5, -10), 4, '#fff6a8') + sparkle(...along(0.75, 11), 3.4, '#ffffff')
        + `<path d="${star(...P1, 7, 3)}" fill="#ffe14d" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`;
    },
    reel: reelColor('#ffe14d'),
  },

  // --- high tier: rich, glowing and strange ---
  {
    id: 'magic-wand',
    name: 'Magic wand',
    draw: (p) => {
      const [mx, my] = along(1, -14);
      return aura('#9b6bff')
        + rodWith(p, '#2a2a33', 3, grip('#f4f4f4', 0.1) + spiral(0.1, 0.92, '#9b6bff', 14) + band(0.84, 0.92, '#f2b705'))
        + orb(p, ...along(0.0, 0), 5.2, '#9b6bff') + gemStone(p, ...along(0.3, 5.4), 3, '#ff7ab8') + gemStone(p, ...along(0.6, 5.4), 3, '#2ee6c5')
        + crescent(p, mx + 2, my + 2, 8, '#f2b705')
        + `<path d="${star(...P1, 11, 4.6)}" fill="#ffe14d" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`
        + sparkle(170, 36, 4) + sparkle(193, 56, 3.4) + sparkle(...along(0.45, -11), 3.2, '#e8d9ff') + sparkle(...along(0.8, 12), 3, '#e8d9ff') + sparkle(158, 76, 2.6, '#ffe14d');
    },
    reel: (p) => orb(p, 108, 124, 5, '#9b6bff'),
  },
  {
    id: 'neon',
    name: 'Neon rod',
    draw: (p) => {
      const bolt = (t0, t1) => {
        const pts = [];
        for (let i = 0; i <= 8; i++) pts.push(along(t0 + ((t1 - t0) * i) / 8, i % 2 ? 2.2 : -2.2).map(n).join(' '));
        return stroke(`M ${pts.join(' L ')}`, '#2ee6c5', 1.6);
      };
      return aura('#2ee6c5', 10, 6.4)
        + rodWith(p, '#e8fff9', R, grip('#2a2a33', 0.22) + ring(0.22, '#2ee6c5', 2) + bolt(0.25, 0.95))
        + [0.35, 0.55, 0.75].map((t) => `<circle cx="${n(along(t, 5.5)[0])}" cy="${n(along(t, 5.5)[1])}" r="4.6" fill="#2ee6c5" opacity=".35"/>` + dot(...along(t, 5.5), 2.4, '#e8fff9')).join('')
        + `<circle cx="${P1[0]}" cy="${P1[1]}" r="9" fill="#2ee6c5" opacity=".3"/><circle cx="${P1[0]}" cy="${P1[1]}" r="5.6" fill="#2ee6c5" opacity=".6"/>` + dot(...P1, 2.8, '#ffffff')
        + sparkle(...along(0.9, -9), 3, '#bffff1') + sparkle(...along(0.18, 11), 2.6, '#bffff1');
    },
    reel: (p) => p.path(ellipse(108, 124, 5, 5), '#2a2a33') + `<circle cx="108" cy="124" r="3" fill="none" stroke="#2ee6c5" stroke-width="1.6"/>`,
  },
  {
    id: 'coral',
    name: 'Coral rod',
    draw: (p) => {
      const branch = (t, side, len) => {
        const [x, y] = along(t, 0);
        const d = `M ${n(x)} ${n(y)} l ${n(side * len * 0.55)} ${n(-len)} m ${n(-side * len * 0.2)} ${n(len * 0.45)} l ${n(-side * len * 0.55)} ${n(-len * 0.55)} m ${n(side * len * 0.55)} ${n(len * 0.5)} l ${n(side * len * 0.5)} ${n(-len * 0.35)}`;
        return stroke(d, INK, 6) + stroke(d, '#ff6f6a', 3.2);
      };
      const [sx, sy] = along(0.2, 0);
      const starfish = `<path d="${star(sx, sy, 9, 4)}" fill="#ff9a3d" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>` + [0, 72, 144, 216, 288].map((a) => dot(sx + 5 * Math.cos(((a - 90) * Math.PI) / 180), sy + 5 * Math.sin(((a - 90) * Math.PI) / 180), 0.9, '#ffe3b0')).join('');
      const kelp = stroke(`M ${pt(0.34, 4)} q 6 -8 0 -15 q -6 -7 1 -14`, INK, 5) + stroke(`M ${pt(0.34, 4)} q 6 -8 0 -15 q -6 -7 1 -14`, '#2fbf6a', 2.4);
      const pearl = (x, y, r = 2.6) => dot(x, y, r, '#f6f2ea') + dot(x - r * 0.3, y - r * 0.3, r * 0.3, '#fff');
      return branch(0.4, 1, 14) + branch(0.55, -1, 15) + branch(0.7, 1, 13) + branch(0.84, -1, 11) + kelp
        + rodWith(p, '#ffa28f', 3.4, grip('#ff6f6a', 0.18) + [0.3, 0.45, 0.6, 0.75].map((t, i) => dot(...along(t, i % 2 ? 1 : -1), 1.1, '#ffd1c4')).join(''))
        + starfish + pearl(...along(0.4, 0), 2.6) + pearl(...along(0.7, 0), 2.6) + guides([0.5, 0.8], '#f6f2ea')
        + p.path(ellipse(...P1, 5.4, 5.4), '#f6f2ea') + `<circle cx="${P1[0] - 1.8}" cy="${P1[1] - 1.8}" r="1.6" fill="#fff"/>` + sparkle(...along(0.95, -11), 3, '#fff');
    },
    reel: (p) => {
      const ribs = [-3, -1.5, 0, 1.5, 3].map((k) => stroke(`M 108 131 L ${n(108 + k * 4)} 114`, '#c24a7e', 1.1)).join('');
      return p.path('M 108 131 L 97 118 Q 108 108 119 118 Z', '#ff9ec4') + ribs + p.path('M 100 131 H 116 V 134 H 100 Z', '#c24a7e');
    },
  },
  {
    id: 'trident',
    name: 'Trident',
    draw: (p) => {
      const prong = (s) => {
        const d = `M ${pt(0.9)} Q ${pt(0.9, 9 * s)} ${pt(0.96, 11 * s)} L ${pt(1.08, 11 * s)}`;
        const barb = `M ${pt(1.08, 11 * s)} L ${pt(1.02, 14 * s)} M ${pt(1.08, 11 * s)} L ${pt(1.02, 8.4 * s)}`;
        return stroke(d, INK, 6) + stroke(barb, INK, 5) + stroke(d, '#9ff0ff', 3) + stroke(barb, '#9ff0ff', 2);
      };
      const [gx, gy] = along(0.9, 0);
      return aura('#3fe6ff', 8, 5)
        + wing(p, ...along(0.22, -2), UP, '#2b9bff', '#9ff0ff', 4, 24) + wing(p, ...along(0.22, 2), DOWN, '#2b6fe8', '#7be8ff', 3, 18)
        + rodWith(p, '#2b6fe8', 3.4, grip('#f2b705', 0.14) + spiral(0.14, 0.88, '#1d4fb8', 12) + [0.38, 0.62].map((t) => ring(t, '#f2b705', 2.6)).join(''))
        + tiny(ellipse(...along(0.0), 4.6, 4.6), '#f2b705', 1.6)
        + prong(1) + prong(-1) + p.path(capsule(...along(0.88), ...along(1.1), 2.5), '#9ff0ff') + p.path(poly(along(1.1, 0), along(1.02, -3.4), along(1.02, 3.4)), '#9ff0ff')
        + stroke(`M ${pt(0.9, -10)} L ${pt(0.9, 10)}`, '#f2b705', 3.2) + orb(p, gx, gy, 4.2, '#3fe6ff')
        + [0.3, 0.5, 0.7].map((t) => gemStone(p, ...along(t, 5.4), 2.6, '#3fe6ff')).join('') + sparkle(...along(1.06, -12), 3, '#e8ffff');
    },
    reel: (p) => orb(p, 108, 124, 5, '#f6f2ea') + stroke('M 103 124 Q 108 120 113 124', '#2b9bff', 1.2),
  },
  {
    id: 'golden',
    name: 'Golden rod',
    draw: (p) => {
      const [tx, ty] = P1;
      const crown = tiny(poly([tx - 7, ty + 4], [tx - 7, ty - 8], [tx - 3.5, ty - 3], [tx, ty - 11], [tx + 3.5, ty - 3], [tx + 7, ty - 8], [tx + 7, ty + 4]), '#f2b705', 1.6);
      return aura('#ffd84d', 10, 6.4)
        + wing(p, ...along(0.2, -2), UP, '#fff3c0', '#ffffff', 5, 30) + wing(p, ...along(0.2, 2), DOWN, '#ffe9a0', '#ffffff', 4, 22)
        + rodWith(p, '#f2b705', 3.8, grip('#c98a00', 0.16) + spiral(0.16, 0.9, '#ffe27a', 13) + [0.34, 0.5, 0.66, 0.82].map((t) => ring(t, '#c98a00', 2.2)).join(''))
        + tiny(ellipse(...along(0.0), 5.4, 5.4), '#f2b705', 1.6) + gemStone(p, ...along(0.0), 3.2, '#d9302a')
        + [[0.3, '#3fa9f5'], [0.46, '#2ee6a0'], [0.62, '#d9302a'], [0.78, '#b46bff']].map(([t, color]) => tiny(ellipse(...along(t, 0), 4.2, 4.2), '#f2b705') + gemStone(p, ...along(t, 0), 2.8, color)).join('')
        + guides([0.4, 0.55, 0.7, 0.88], '#fff3c0') + crown + gemStone(p, tx, ty - 1, 3.2, '#d9302a') + dot(tx - 4.6, ty - 8.6, 1.4, '#fff') + dot(tx + 4.6, ty - 8.6, 1.4, '#fff') + dot(tx, ty - 11.6, 1.4, '#fff')
        + sparkle(tx + 13, ty - 9, 4.4, '#fff6c8') + sparkle(tx - 13, ty + 1, 3.4, '#fff6c8') + sparkle(...along(0.58, -12), 3.2, '#fff6c8') + sparkle(...along(0.35, 13), 3, '#fff6c8');
    },
    reel: (p) => reelBig(p, '#f2b705', '#c98a00') + gemStone(p, 106, 128, 3, '#d9302a') + `<circle cx="106" cy="128" r="6.2" fill="none" stroke="#fff3c0" stroke-width="1" stroke-dasharray="2 2"/>`,
  },
];

// ---------- the catalog ----------

/** Default star level for the item at each position in a list: 0 for the three starters, then climbing (one star level is 9 small catches). */
export const STAR_CURVE = [0, 0, 0, 1, 2, 3, 4, 6, 8, 10, 13, 16, 20, 24, 28];
export const STARTERS = 3;

/** Staggers the lists so different slots do not all unlock on the same catch. */
function withStars(list, slotIndex) {
  return list.map((item, i) => ({ ...item, stars: item.stars ?? (i < STARTERS ? 0 : (STAR_CURVE[i] ?? STAR_CURVE.at(-1) + (i - STAR_CURVE.length + 1) * 4) + slotIndex) }));
}

/** @type {Record<string, {id: string, name: string, stars: number, draw?: Function, back?: Function, front?: Function, sleeve?: string, reel?: Function}[]>} */
export const ITEMS = {
  hair: withStars(hair, 0),
  hat: withStars(hats, 1),
  coat: withStars(coats, 2),
  boots: withStars(boots, 3),
  pole: withStars(poles, 4),
};

