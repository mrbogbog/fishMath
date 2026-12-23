// Procedural fish renderer. See overview.md section 8.
//
// fishSvg(fish, options) is a pure function: the same config, time, and options
// always give the same SVG string. No DOM access, so it can run in Node tests
// as well as in the browser.
//
// Coordinates: the fish faces right, body length is 100 units centered on the
// origin (nose at x = 50, tail base at x = -45). Real pixel size comes from
// fish.size times the pxPerUnit option.

import { createRng } from './rng.js';
import { LOOK_DEFAULTS } from './fish-schema.js';

const n = (v) => Math.round(v * 100) / 100;
const escapeXml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Fill in any missing `look` fields from the defaults. */
export function resolveLook(fish) {
  const look = fish.look ?? {};
  const colors = { ...LOOK_DEFAULTS.colors, ...look.colors };
  colors.fin = colors.fin ?? colors.accent;
  return { ...LOOK_DEFAULTS, ...look, colors };
}

export function geometry(look) {
  const ry = 100 / look.bodyRatio / 2; // half the body height
  const p = Math.max(2.5, ry * 0.3); // half-height where the tail attaches
  const tailLen = 26 * look.tailSize;
  const tailH = (ry * 1.2 + 5) * (0.7 + 0.3 * look.tailSize);
  const finH = ry * 0.45 + 5;
  const half = Math.max(ry + finH * 1.4, tailH, ry + 8) + 6;
  const minX = -45 - tailLen - 12;
  const maxX = 50 + (look.whiskers ? 16 : 0) + 6;
  return { ry, p, tailLen, tailH, finH, half, minX, maxX, width: maxX - minX, height: half * 2 };
}

/** Size of the drawn fish in pixels. */
export function fishSize(fish, { pxPerUnit = 0.8, pad = 0 } = {}) {
  const g = geometry(resolveLook(fish));
  const scale = fish.size * pxPerUnit;
  return { width: (g.width + pad * 2) * scale, height: (g.height + pad * 2) * scale };
}

/**
 * Collision shape in pixels, relative to the body center: an ellipse with
 * half-width halfW (the mouth is at x = +halfW when facing right) and half-height halfH.
 */
export function fishCollider(fish, { pxPerUnit = 0.8 } = {}) {
  const g = geometry(resolveLook(fish));
  const scale = fish.size * pxPerUnit;
  return { halfW: 50 * scale, halfH: g.ry * scale, scale };
}

/**
 * Where the body center sits inside the drawn SVG image, in pixels. Subtract this
 * from the fish's world position to place the image.
 */
export function fishAnchor(fish, { flip = false, pxPerUnit = 0.8, pad = 0 } = {}) {
  const g = geometry(resolveLook(fish));
  const scale = fish.size * pxPerUnit;
  return { x: ((flip ? g.maxX : -g.minX) + pad) * scale, y: (g.half + pad) * scale };
}

export function bodyPath({ ry, p }) {
  const k = ry * 1.3;
  return `M 50 0 C 38 ${n(-k)} -22 ${n(-k)} -45 ${n(-p)} L -45 ${n(p)} C -22 ${n(k)} 38 ${n(k)} 50 0 Z`;
}

export function tailPath(look, g) {
  const { p, tailLen: tl, tailH: th } = g;
  if (look.tail === 'round') {
    return `M 3 ${n(-p)} C ${n(-tl * 0.5)} ${n(-th * 1.5)} ${n(-tl * 1.15)} ${n(-th * 0.6)} ${n(-tl)} 0 C ${n(-tl * 1.15)} ${n(th * 0.6)} ${n(-tl * 0.5)} ${n(th * 1.5)} 3 ${n(p)} Z`;
  }
  if (look.tail === 'pointed') {
    return `M 3 ${n(-p)} Q ${n(-tl * 0.6)} ${n(-th * 0.8)} ${n(-tl)} 0 Q ${n(-tl * 0.6)} ${n(th * 0.8)} 3 ${n(p)} Z`;
  }
  return `M 3 ${n(-p)} L ${n(-tl)} ${n(-th)} L ${n(-tl * 0.62)} 0 L ${n(-tl)} ${n(th)} L 3 ${n(p)} Z`;
}

export function dorsalPath(look, { ry, finH }) {
  const base = -ry * 0.6;
  const top = -(ry + finH);
  if (look.dorsal === 'smooth') {
    return `M -16 ${n(base)} C -10 ${n(top * 1.45)} 14 ${n(top * 1.45)} 24 ${n(base)} Z`;
  }
  if (look.dorsal === 'spiny') {
    const t = (h) => n(-(ry + finH * h));
    const v = n(-(ry + finH * 0.3));
    return `M -16 ${n(base)} L -12 ${t(1)} L -7 ${v} L -2 ${t(1.1)} L 3 ${v} L 8 ${t(1)} L 13 ${v} L 18 ${t(0.8)} L 24 ${n(base)} Z`;
  }
  if (look.dorsal === 'long') {
    return `M -46 ${n(-ry * 0.55)} L -38 ${n(top * 1.15)} L -14 ${n(-ry * 0.55)} Z`;
  }
  return '';
}

export function analPath(look, { ry, finH }) {
  const base = ry * 0.6;
  const x = look.dorsal === 'long' ? -38 : -26;
  return `M ${x} ${n(base)} L ${x + 4} ${n(ry + finH * 0.75)} L ${x + 18} ${n(base)} Z`;
}

export function patternMarkup(look, g, id) {
  const { accent } = look.colors;
  const { ry } = g;
  const rng = createRng(hashSeed(id));
  switch (look.pattern) {
    case 'stripes': {
      const xs = [-26, -10, 6, 22];
      return xs.map((x) => `<rect x="${x}" y="${n(-ry * 1.6)}" width="7" height="${n(ry * 3.2)}" fill="${accent}" opacity="0.8" transform="skewX(-8)"/>`).join('');
    }
    case 'spots': {
      const dots = [];
      for (let i = 0; i < 14; i++) {
        const x = -34 + rng() * 74;
        const y = (rng() * 1.2 - 0.75) * ry * 0.9;
        const r = Math.max(1.6, ry * (0.07 + rng() * 0.07));
        dots.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${accent}"/>`);
      }
      return dots.join('');
    }
    case 'mottled': {
      const blobs = [];
      for (let i = 0; i < 7; i++) {
        const x = -34 + rng() * 70;
        const y = (rng() * 1.5 - 0.85) * ry * 0.8;
        blobs.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(4 + rng() * 6)}" ry="${n(ry * (0.18 + rng() * 0.22))}" fill="${accent}" opacity="0.9" transform="rotate(${n(rng() * 60 - 30)} ${n(x)} ${n(y)})"/>`);
      }
      return blobs.join('');
    }
    case 'lateral':
      return `<path d="M -44 ${n(-ry * 0.1)} Q 0 ${n(-ry * 0.3)} 42 ${n(-ry * 0.08)} L 42 ${n(ry * 0.16)} Q 0 ${n(ry * 0.3)} -44 ${n(ry * 0.12)} Z" fill="${accent}" opacity="0.85"/>`;
    default:
      return '';
  }
}

/**
 * Render a fish as an SVG string.
 * @param {object} fish  Fish config (see fish.json).
 * @param {{time?: number, flip?: boolean, pxPerUnit?: number}} [options]
 *   time: seconds, drives the tail wag and fin flutter. flip: face left.
 *   pxPerUnit: base scale; the fish's own `size` multiplies it.
 */
export function fishSvg(fish, { time = 0, flip = false, pxPerUnit = 0.8 } = {}) {
  const look = resolveLook(fish);
  const g = geometry(look);
  const { ry } = g;
  const { body, accent, belly, fin, outline } = look.colors;
  const safeId = String(fish.id).replace(/[^a-z0-9_-]/gi, '_');
  const clipId = `fish-body-${safeId}`;
  const scale = fish.size * pxPerUnit;
  const stroke = `stroke="${outline}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;

  const tailWag = Math.sin(time * 7) * 12;
  const finFlutter = Math.sin(time * 5 + 1) * 6;
  const eyeR = Math.min(6, Math.max(3.2, ry * 0.28));
  const eyeY = -ry * 0.2;

  const parts = [];

  // Behind the body: tail, dorsal and anal fins.
  parts.push(`<g transform="translate(-45 0) rotate(${n(tailWag)})"><path d="${tailPath(look, g)}" fill="${fin}" ${stroke}/><path d="M 0 0 L ${n(-g.tailLen * 0.8)} 0" stroke="${outline}" stroke-width="1" opacity="0.3" fill="none"/></g>`);
  const dorsal = dorsalPath(look, g);
  if (dorsal) parts.push(`<path d="${dorsal}" fill="${fin}" ${stroke}/>`);
  parts.push(`<path d="${analPath(look, g)}" fill="${fin}" ${stroke}/>`);

  // Body, clipped belly and pattern.
  parts.push(`<path d="${bodyPath(g)}" fill="${body}"/>`);
  parts.push(
    `<g clip-path="url(#${clipId})">` +
      `<path d="M -60 ${n(ry * 0.3)} Q 0 ${n(ry * 0.08)} 60 ${n(ry * 0.3)} L 60 ${n(ry * 2)} L -60 ${n(ry * 2)} Z" fill="${belly}"/>` +
      patternMarkup(look, g, safeId) +
      `</g>`,
  );
  parts.push(`<path d="${bodyPath(g)}" fill="none" ${stroke}/>`);

  // Gill line and optional dark gill spot.
  parts.push(`<path d="M 27 ${n(-ry * 0.5)} Q 22 0 27 ${n(ry * 0.5)}" fill="none" stroke="${outline}" stroke-width="1.2" opacity="0.5" stroke-linecap="round"/>`);
  if (look.gillSpot) parts.push(`<ellipse cx="23" cy="${n(-ry * 0.15)}" rx="5" ry="${n(Math.max(3, ry * 0.22))}" fill="${outline}" opacity="0.85"/>`);

  // Pectoral fin (in front of the body).
  parts.push(`<path d="M 20 ${n(ry * 0.3)} Q 8 ${n(ry * 0.1)} 2 ${n(ry * 0.5 + 3)} Q 14 ${n(ry * 0.6 + 2)} 20 ${n(ry * 0.3)} Z" fill="${fin}" ${stroke} transform="rotate(${n(finFlutter)} 20 ${n(ry * 0.3)})"/>`);

  // Whiskers (barbels).
  if (look.whiskers) {
    const w = (path) => `<path d="${path}" fill="none" stroke="${outline}" stroke-width="1.8" stroke-linecap="round"/>`;
    parts.push(w(`M 47 ${n(ry * 0.2)} Q 56 ${n(ry * 0.2)} 64 ${n(ry * 0.55)}`));
    parts.push(w(`M 47 ${n(ry * 0.05)} Q 57 ${n(-ry * 0.05)} 65 ${n(-ry * 0.2)}`));
  }

  // Mouth and eye.
  parts.push(`<path d="M 49 ${n(ry * 0.08)} Q 45 ${n(ry * 0.22)} 41 ${n(ry * 0.14)}" fill="none" stroke="${outline}" stroke-width="1.4" stroke-linecap="round"/>`);
  parts.push(
    `<circle cx="37" cy="${n(eyeY)}" r="${n(eyeR)}" fill="#fff" stroke="${outline}" stroke-width="1.2"/>` +
      `<circle cx="${n(38 + eyeR * 0.15)}" cy="${n(eyeY)}" r="${n(eyeR * 0.55)}" fill="${outline}"/>` +
      `<circle cx="${n(38.5 + eyeR * 0.15)}" cy="${n(eyeY - eyeR * 0.2)}" r="${n(eyeR * 0.18)}" fill="#fff"/>`,
  );

  const flipTransform = flip ? ' transform="scale(-1 1)"' : '';
  const vb = `${n(flip ? -g.maxX : g.minX)} ${n(-g.half)} ${n(g.width)} ${n(g.height)}`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${n(g.width * scale)}" height="${n(g.height * scale)}" role="img" aria-label="${escapeXml(fish.name)}">` +
    `<defs><clipPath id="${clipId}"><path d="${bodyPath(g)}"/></clipPath></defs>` +
    `<g${flipTransform}>${parts.join('')}</g></svg>`
  );
}
