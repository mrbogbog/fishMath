// Rendering styles for the angler and the fish. See STYLE.md and design/proposals.html.
//
// The game uses the 'arcade' style (chosen by tester vote). The other three exist for the
// comparison page. All four are drawn from the same shapes and differ only in how they are
// painted. Honest limits: "Painted" and "Pixel" are vector approximations of hand-made art.

import { fishSvg, resolveLook, geometry, bodyPath, tailPath, dorsalPath, analPath, patternMarkup } from './fish-render.js';

export const STYLES = [
  { id: 'storybook', letter: 'A', name: 'Storybook', blurb: 'Clean outlines, flat colors. Where the game is today, polished.' },
  { id: 'painted', letter: 'B', name: 'Painted', blurb: 'No outlines, soft gradients, scales and light. Closest to a naturalistic look.' },
  { id: 'pixel', letter: 'C', name: 'Pixel', blurb: 'Chunky low-resolution pixels with a limited palette.' },
  { id: 'arcade', letter: 'D', name: 'Arcade Pop', blurb: 'Thick outlines, cel-shaded highlights, glossy and bold.' },
];

/** Backgrounds for the gallery cards, so each style is seen in its own setting. */
export const BACKDROPS = {
  storybook: 'linear-gradient(#5fb0d0, #3d89ab)',
  painted:
    'linear-gradient(100deg, transparent 18%, rgba(255,255,255,.07) 26%, transparent 34%), linear-gradient(100deg, transparent 52%, rgba(255,255,255,.05) 60%, transparent 68%), linear-gradient(#1f7a9a, #0f3f5a 62%, #08222f)',
  pixel: 'repeating-linear-gradient(0deg, #2b4c7e 0 12px, #284676 12px 24px)',
  arcade: 'linear-gradient(#3ee0ff, #2b7bff 58%, #4b2bd9)',
};

// ---------- color helpers ----------

const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Blend two #rrggbb colors; t = 0 gives a, t = 1 gives b. */
export function mix(a, b, t) {
  const pa = parse(a);
  const pb = parse(b);
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
export const light = (c, t) => mix(c, '#ffffff', t);
export const dark = (c, t) => mix(c, '#0b1a26', t);

const n = (v) => Math.round(v * 100) / 100;
const OUTLINE = '#1b2a35';
let counter = 0;
/** Extra room around a styled fish so thick outlines are not clipped (use with fishAnchor and fishSize). */
export const FISH_PAD = 4;

/**
 * A painter turns "shape + color" into SVG, according to the style:
 * flat + outline (storybook, pixel), smooth gradient with no outline (painted),
 * or hard-edged cel shading with a thick outline (arcade).
 */
export function makePainter(style) {
  const id = `p${++counter}`;
  const defs = [];
  let k = 0;
  const sw = { storybook: 1.6, painted: 0, pixel: 1.4, arcade: 3.4 }[style];
  const grad = (stops) => {
    const gid = `${id}g${++k}`;
    defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`);
    return `url(#${gid})`;
  };
  const painter = {
    id,
    sw,
    outline: OUTLINE,
    fill(color) {
      if (style === 'painted') return grad([[0, light(color, 0.22)], [0.45, color], [1, dark(color, 0.38)]]);
      if (style === 'arcade') {
        const hi = light(color, 0.35);
        const lo = dark(color, 0.25);
        return grad([[0, hi], [0.34, hi], [0.34, color], [0.74, color], [0.74, lo], [1, lo]]);
      }
      return color;
    },
    strokeAttr() {
      return sw ? `stroke="${OUTLINE}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"` : '';
    },
    path(d, color, extra = '') {
      return `<path d="${d}" fill="${painter.fill(color)}" ${painter.strokeAttr()} ${extra}/>`;
    },
    /** Outline only, no fill. */
    line(d, extra = '') {
      return `<path d="${d}" fill="none" ${painter.strokeAttr()} ${extra}/>`;
    },
    addDef(markup) {
      defs.push(markup);
    },
    defs: () => defs.join(''),
  };
  return painter;
}

// ---------- shape helpers ----------

/** A rounded bar from point 1 to point 2 with radius r (limbs, rods). */
export function capsule(x1, y1, x2, y2, r) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * r;
  const ny = (dx / len) * r;
  return `M ${n(x1 + nx)} ${n(y1 + ny)} L ${n(x2 + nx)} ${n(y2 + ny)} A ${r} ${r} 0 0 0 ${n(x2 - nx)} ${n(y2 - ny)} L ${n(x1 - nx)} ${n(y1 - ny)} A ${r} ${r} 0 0 0 ${n(x1 + nx)} ${n(y1 + ny)} Z`;
}
export const ellipse = (cx, cy, rx, ry) => `M ${n(cx - rx)} ${cy} a ${rx} ${ry} 0 1 0 ${n(rx * 2)} 0 a ${rx} ${ry} 0 1 0 ${n(-rx * 2)} 0 Z`;

// ---------- the angler ----------

/**
 * Customization options. Skin, hair color and eye color are palette choices; hair style, hat,
 * coat, boots, pants and rod are swappable items.
 */
export const CHAR_VARIANTS = [
  { skin: '#f2c9a0', hair: '#5a3a22', hairStyle: 'short', eyes: '#3b7ea1', hatStyle: 'bucket', hat: '#e8c547', coat: '#d55e00', pants: '#34495e', boots: '#4a3a2a', pole: '#6b4423' },
  { skin: '#8d5a3c', hair: '#1c1410', hairStyle: 'curly', eyes: '#4a2c17', hatStyle: 'cap', hat: '#2f8f6a', coat: '#2d6a9f', pants: '#2b2f3a', boots: '#7a4b1f', pole: '#3f3f46' },
  { skin: '#e8b896', hair: '#b5452a', hairStyle: 'long', eyes: '#4f8f4f', hatStyle: 'straw', hat: '#e9d9a4', coat: '#7b5ea7', pants: '#4a5d3a', boots: '#3a2e25', pole: '#8a6a3a' },
  { skin: '#c68b59', hair: '#e8d9a0', hairStyle: 'short', eyes: '#6a4a8f', hatStyle: 'cap', hat: '#c0392b', coat: '#2f8f6a', pants: '#3a3f5a', boots: '#222831', pole: '#5a5a66' },
];

/** Where the rod tip is in the character's own 190 x 200 drawing. */
export const CHAR_ROD_TIP = { x: 182, y: 44 };
/** Where the boots rest (the dock surface) and the horizontal middle between the feet. */
export const CHAR_FLOOR = { x: 77, y: 186 };

/**
 * The angler's SVG pieces. `dock: false` leaves out the little dock plank and `line: false` leaves out
 * the fishing line and hook (the game draws its own).
 */
export function characterParts(style, o = CHAR_VARIANTS[0], { dock = true, line = true } = {}) {
  const p = makePainter(style);
  const big = style === 'arcade' ? 1.25 : 1; // bigger eyes for the cartoon style
  const skinDark = dark(o.skin, 0.14);
  const out = [];

  // Dock, contact shadow, rod and line.
  if (dock) {
    out.push(p.path('M 6 186 H 184 V 200 H 6 Z', '#9a6b3a'));
    for (const x of [46, 96, 146]) out.push(`<path d="M ${x} 186 V 200" stroke="${OUTLINE}" stroke-width="1" opacity=".45"/>`);
  }
  out.push(`<ellipse cx="78" cy="186.5" rx="34" ry="3.6" fill="#000" opacity="${style === 'painted' ? 0.3 : 0.18}"/>`);
  out.push(p.path(capsule(112, 121, 182, 44, 1.9), o.pole));
  if (line) {
    const lineW = style === 'pixel' ? 2.6 : 1.1;
    out.push(`<path d="M 182 44 Q 187 84 184 121" fill="none" stroke="#e8f4f8" stroke-width="${lineW}" opacity=".9"/>`);
    out.push(`<path d="M 184 121 v 6 q 0 6 -6 4" fill="none" stroke="#dfe7ec" stroke-width="${style === 'pixel' ? 2.6 : 1.6}" stroke-linecap="round"/>`);
  }

  // Legs and boots.
  out.push(p.path(capsule(60, 138, 59, 174, 7), o.pants), p.path(capsule(84, 138, 84, 174, 7), o.pants));
  out.push(p.path('M 51 170 H 67 V 180 Q 77 181 78 186 H 51 Z', o.boots), p.path('M 76 170 H 92 V 180 Q 102 181 103 186 H 76 Z', o.boots));

  // Neck, coat, collar, belt, buttons.
  out.push(p.path('M 68 84 H 82 V 96 H 68 Z', skinDark));
  out.push(p.path('M 48 100 Q 48 91 58 91 H 90 Q 100 91 100 100 L 104 152 Q 74 158 44 152 Z', o.coat));
  out.push(p.path('M 45.5 132 H 102.5 V 139 H 45.5 Z', dark(o.coat, 0.25)));
  out.push(p.path('M 63 91 L 74 103 L 85 91 Z', light(o.coat, 0.28)));
  for (const y of [112, 124, 145]) out.push(`<circle cx="74" cy="${y}" r="2" fill="${dark(o.coat, 0.45)}"/>`);

  // Hair behind the head.
  if (o.hairStyle === 'long') out.push(p.path('M 56 62 C 41 78 43 106 49 114 L 67 105 L 64 68 Z', o.hair));
  if (o.hairStyle === 'curly') {
    const puffs = [[58, 58, 10], [71, 49, 11], [85, 53, 10], [52, 71, 8], [91, 63, 6.5]];
    if (p.sw) for (const [cx, cy, r] of puffs) out.push(`<path d="${ellipse(cx, cy, r, r)}" fill="${OUTLINE}" stroke="${OUTLINE}" stroke-width="${p.sw * 2}" stroke-linejoin="round"/>`);
    for (const [cx, cy, r] of puffs) out.push(`<path d="${ellipse(cx, cy, r, r)}" fill="${p.fill(o.hair)}"/>`);
  }

  // Head, ear.
  out.push(p.path(ellipse(74, 70, 17, 19), o.skin));
  out.push(p.path(ellipse(57, 72, 3.6, 5), skinDark));

  // Front hair, then hat.
  if (o.hairStyle !== 'curly') out.push(p.path('M 55 70 C 51 47 70 39 85 46 C 93 50 93 60 91 67 C 86 58 72 55 62 60 C 58 63 57 66 55 70 Z', o.hair));
  if (o.hatStyle === 'bucket') {
    out.push(p.path('M 57 53 Q 58 33 74 32 Q 90 33 91 53 Z', o.hat));
    out.push(p.path('M 57.5 46 Q 74 52 90.5 46 L 91 53 Q 74 58 57 53 Z', dark(o.hat, 0.3)));
    out.push(p.path(ellipse(74, 54, 26, 5.5), o.hat));
  } else if (o.hatStyle === 'cap') {
    out.push(p.path('M 57 55 Q 58 35 75 35 Q 92 37 92 55 Z', o.hat));
    out.push(p.path('M 86 53 Q 108 51 110 58 Q 99 61 86 58 Z', dark(o.hat, 0.2)));
    out.push(`<circle cx="75" cy="35.5" r="2" fill="${dark(o.hat, 0.35)}"/>`);
  } else {
    out.push(p.path('M 60 53 Q 61 33 74 33 Q 88 33 89 53 Z', o.hat));
    out.push(p.path('M 60 47 Q 74 52 89 47 L 89 53 Q 74 57 60 53 Z', '#c0392b'));
    out.push(p.path(ellipse(74, 54, 33, 7), o.hat));
  }

  // Face.
  out.push(`<path d="M 78 62 Q 83 59.5 88 62" fill="none" stroke="${dark(o.hair, 0.1)}" stroke-width="1.9" stroke-linecap="round"/>`);
  out.push(p.path(ellipse(91, 73, 2.6, 2.4), o.skin));
  out.push(`<ellipse cx="83" cy="68" rx="${n(4.4 * big)}" ry="${n(5 * big)}" fill="#fff"/>`);
  out.push(`<circle cx="84" cy="68.4" r="${n(3 * big)}" fill="${o.eyes}"/><circle cx="84.4" cy="68.4" r="${n(1.5 * big)}" fill="#0b1a26"/><circle cx="85.4" cy="66.6" r="${n(1 * big)}" fill="#fff"/>`);
  out.push(`<path d="M 82 80 Q 86.5 83.5 91 80" fill="none" stroke="${dark(o.skin, 0.55)}" stroke-width="1.5" stroke-linecap="round"/>`);
  out.push('<circle cx="79" cy="77" r="4" fill="#ff7a7a" opacity=".22"/>');

  // Front arm and hand holding the rod.
  out.push(p.path(capsule(88, 104, 114, 119, 6.5), light(o.coat, 0.08)));
  out.push(p.path(ellipse(116, 119, 5.5, 5.5), o.skin));
  out.push(p.path(ellipse(108, 124, 4.5, 4.5), '#b0b8bf'));

  return { defs: p.defs(), body: out.join('') };
}

/** The angler, facing right, standing on a dock plank, holding a rod. viewBox 190 x 200. */
export function characterSvg(style, o = CHAR_VARIANTS[0]) {
  const { defs, body } = characterParts(style, o);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 200" width="190" height="200" role="img" aria-label="Angler, ${style} style"><defs>${defs}</defs>${body}</svg>`;
}

// ---------- fish ----------

/**
 * A fish in one of the four styles (no size scaling, so styles compare at equal size).
 * Storybook is the game's current renderer. Painted, Pixel and Arcade reuse the same
 * shapes so species stay recognisable and distinguishable.
 */
export function fishStyledSvg(fish, style, { time = 0, flip = false, pxPerUnit = null } = {}) {
  // pxPerUnit null: intrinsic size for side-by-side comparison. A number: in-game size (fish.size x pxPerUnit).
  if (style === 'storybook') return fishSvg(pxPerUnit === null ? { ...fish, size: 1 } : fish, { time, flip, pxPerUnit: pxPerUnit ?? 1.2 });

  const look = resolveLook(fish);
  const g = geometry(look);
  const { ry } = g;
  const p = makePainter(style);
  const painted = style === 'painted';
  const { body, belly, fin, accent } = look.colors;
  const clipId = `${p.id}clip`;
  const blurId = `${p.id}blur`;
  const wag = Math.sin(time * 7) * 12;
  const out = [];

  p.addDef(`<clipPath id="${clipId}"><path d="${bodyPath(g)}"/></clipPath>`);
  if (painted) {
    p.addDef(`<filter id="${blurId}" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="${n(Math.max(1.5, ry * 0.2))}"/></filter>`);
    p.addDef(`<pattern id="${p.id}sc" width="9" height="7" patternUnits="userSpaceOnUse"><path d="M 0 7 Q 4.5 0 9 7" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="1"/></pattern>`);
  }
  const finOpacity = painted ? 'opacity=".88"' : '';

  // Tail (with fin rays when painted), dorsal and anal fins.
  const rays = painted
    ? [-0.7, -0.35, 0, 0.35, 0.7].map((f) => `<path d="M 2 0 L ${n(-g.tailLen * 0.95)} ${n(g.tailH * f)}" stroke="#000" stroke-opacity=".14" stroke-width=".8" fill="none"/>`).join('')
    : '';
  out.push(`<g transform="translate(-45 0) rotate(${n(wag)})">${p.path(tailPath(look, g), fin, finOpacity)}${rays}</g>`);
  const dorsal = dorsalPath(look, g);
  if (dorsal) out.push(p.path(dorsal, fin, finOpacity));
  out.push(p.path(analPath(look, g), fin, finOpacity));

  // Body, then belly, pattern and shading clipped to it.
  out.push(p.path(bodyPath(g), body));
  const inside = [];
  if (painted) {
    inside.push(`<ellipse cx="0" cy="${n(ry * 1.05)}" rx="64" ry="${n(ry * 0.8)}" fill="${belly}" filter="url(#${blurId})"/>`);
    inside.push(`<g opacity=".7">${patternMarkup(look, g, String(fish.id))}</g>`);
    inside.push(`<rect x="-60" y="${n(-ry * 1.6)}" width="120" height="${n(ry * 3.2)}" fill="url(#${p.id}sc)"/>`);
    inside.push(`<ellipse cx="8" cy="${n(-ry * 0.55)}" rx="34" ry="${n(Math.max(1.6, ry * 0.17))}" fill="#fff" opacity=".3" filter="url(#${blurId})"/>`);
  } else {
    inside.push(`<path d="M -60 ${n(ry * 0.3)} Q 0 ${n(ry * 0.08)} 60 ${n(ry * 0.3)} L 60 ${n(ry * 2)} L -60 ${n(ry * 2)} Z" fill="${belly}"/>`);
    inside.push(patternMarkup(look, g, String(fish.id)));
    if (style === 'arcade') {
      inside.push(`<path d="M 32 ${n(-ry * 0.66)} Q 0 ${n(-ry * 1.1)} -26 ${n(-ry * 0.78)} Q 0 ${n(-ry * 0.74)} 32 ${n(-ry * 0.66)} Z" fill="#fff" opacity=".55"/>`);
    }
  }
  out.push(`<g clip-path="url(#${clipId})">${inside.join('')}</g>`);
  if (p.sw) out.push(`<path d="${bodyPath(g)}" fill="none" ${p.strokeAttr()}/>`);

  // Gill, pectoral fin, whiskers, mouth.
  out.push(`<path d="M 27 ${n(-ry * 0.5)} Q 22 0 27 ${n(ry * 0.5)}" fill="none" stroke="${OUTLINE}" stroke-width="1.2" opacity="${painted ? 0.35 : 0.5}" stroke-linecap="round"/>`);
  if (look.gillSpot) out.push(`<ellipse cx="23" cy="${n(-ry * 0.15)}" rx="5" ry="${n(Math.max(3, ry * 0.22))}" fill="${OUTLINE}" opacity=".85"/>`);
  out.push(p.path(`M 20 ${n(ry * 0.3)} Q 8 ${n(ry * 0.1)} 2 ${n(ry * 0.5 + 3)} Q 14 ${n(ry * 0.6 + 2)} 20 ${n(ry * 0.3)} Z`, fin, finOpacity));
  if (look.whiskers) {
    for (const d of [`M 47 ${n(ry * 0.2)} Q 56 ${n(ry * 0.2)} 64 ${n(ry * 0.55)}`, `M 47 ${n(ry * 0.05)} Q 57 ${n(-ry * 0.05)} 65 ${n(-ry * 0.2)}`]) {
      out.push(`<path d="${d}" fill="none" stroke="${painted ? dark(body, 0.5) : OUTLINE}" stroke-width="1.8" stroke-linecap="round"/>`);
    }
  }
  out.push(`<path d="M 49 ${n(ry * 0.08)} Q 45 ${n(ry * 0.22)} 41 ${n(ry * 0.14)}" fill="none" stroke="${painted ? dark(body, 0.55) : OUTLINE}" stroke-width="1.4" stroke-linecap="round"/>`);

  // Eye.
  const eyeY = -ry * 0.2;
  if (painted) {
    const r = Math.min(6, Math.max(3.4, ry * 0.3));
    out.push(`<circle cx="37" cy="${n(eyeY)}" r="${n(r)}" fill="#e3b94f"/><circle cx="37.4" cy="${n(eyeY)}" r="${n(r * 0.66)}" fill="#0b1a26"/><circle cx="${n(38.6)}" cy="${n(eyeY - r * 0.3)}" r="${n(r * 0.2)}" fill="#fff" opacity=".9"/>`);
  } else {
    const r = style === 'arcade' ? Math.min(8, Math.max(4.6, ry * 0.38)) : Math.min(6, Math.max(3.2, ry * 0.28));
    out.push(`<circle cx="37" cy="${n(eyeY)}" r="${n(r)}" fill="#fff" ${p.strokeAttr()}/><circle cx="${n(38 + r * 0.15)}" cy="${n(eyeY)}" r="${n(r * 0.55)}" fill="${OUTLINE}"/><circle cx="${n(38.5 + r * 0.15)}" cy="${n(eyeY - r * 0.2)}" r="${n(r * 0.2)}" fill="#fff"/>`);
  }

  const pad = FISH_PAD;
  const vb = [n(flip ? -g.maxX - pad : g.minX - pad), n(-g.half - pad), n(g.width + pad * 2), n(g.height + pad * 2)];
  const scale = pxPerUnit === null ? 1 : fish.size * pxPerUnit;
  const content = flip ? `<g transform="scale(-1 1)">${out.join('')}</g>` : out.join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${n(vb[2] * scale)}" height="${n(vb[3] * scale)}" role="img" aria-label="${fish.name}, ${style} style"><defs>${p.defs()}</defs>${content}</svg>`;
}

// ---------- pixel look ----------

/**
 * Turn an SVG string into chunky pixel art: draw it tiny, snap transparency and reduce the
 * colors, then let the page scale it up without smoothing. Browser only (needs canvas).
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function pixelate(svg, { width = 64, levels = 6 } = {}) {
  const m = /viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/.exec(svg);
  const ratio = m ? Number(m[2]) / Number(m[1]) : 1;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const w = width;
  const h = Math.max(1, Math.round(width * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const step = 255 / (levels - 1);
  for (let i = 0; i < data.data.length; i += 4) {
    if (data.data[i + 3] < 110) {
      data.data[i + 3] = 0;
      continue;
    }
    data.data[i + 3] = 255;
    for (let c = 0; c < 3; c++) data.data[i + c] = Math.round(data.data[i + c] / step) * step;
  }
  ctx.putImageData(data, 0, 0);
  canvas.style.imageRendering = 'pixelated';
  canvas.className = 'pixel-art';
  return canvas;
}

/** Put art in an element: SVG as-is, or pixelated for the pixel style. */
export async function mountArt(el, svg, style, { pixelWidth = 64 } = {}) {
  if (style !== 'pixel') {
    el.innerHTML = svg;
    return;
  }
  el.replaceChildren(await pixelate(svg, { width: pixelWidth }));
}
