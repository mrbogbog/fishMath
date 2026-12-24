// Draws the angler wearing a look (skin, hair and eye colors plus the chosen items) in the Arcade Pop style.
// Pure: returns SVG markup in the 190 x 200 coordinate space of the base figure (see STYLE.md).
// The pieces are layered back to front, and every item uses the shared anchor points, so any mix fits.

import { makePainter, capsule, ellipse, light, dark } from './art.js';
import { findItem, defaultLook } from './cosmetics.js';

const OUTLINE = '#1b2a35';
const n = (v) => Math.round(v * 100) / 100;

/**
 * @param {{colors: {skin: string, hair: string, eyes: string}, items: Record<string, string|null>}} look
 * @param {{dock?: boolean, line?: boolean}} [options] `dock: false` leaves out the plank, `line: false` the fishing line and hook.
 */
export function anglerParts(look = defaultLook(), { dock = true, line = true } = {}) {
  const base = defaultLook();
  const c = look.colors;
  const pick = (slot) => (look.items[slot] === null ? null : findItem(slot, look.items[slot]) ?? findItem(slot, base.items[slot]));
  const hairItem = pick('hair');
  const hatItem = pick('hat');
  const coatItem = pick('coat');
  const bootsItem = pick('boots');
  const poleItem = pick('pole');

  const p = makePainter('arcade');
  const big = 1.25; // bigger eyes for the cartoon style
  const skinDark = dark(c.skin, 0.14);
  const out = [];

  // Dock plank, contact shadow, rod and line.
  if (dock) {
    out.push(p.path('M 6 186 H 184 V 200 H 6 Z', '#9a6b3a'));
    for (const x of [46, 96, 146]) out.push(`<path d="M ${x} 186 V 200" stroke="${OUTLINE}" stroke-width="1" opacity=".45"/>`);
  }
  out.push('<ellipse cx="78" cy="186.5" rx="34" ry="3.6" fill="#000" opacity="0.18"/>');
  out.push(poleItem.draw(p, c));
  if (line) {
    out.push('<path d="M 182 44 Q 187 84 184 121" fill="none" stroke="#e8f4f8" stroke-width="1.1" opacity=".9"/>');
    out.push('<path d="M 184 121 v 6 q 0 6 -6 4" fill="none" stroke="#dfe7ec" stroke-width="1.6" stroke-linecap="round"/>');
  }

  out.push(bootsItem.draw(p, c)); // legs, pants and boots
  out.push(p.path('M 68 84 H 82 V 96 H 68 Z', skinDark)); // neck
  out.push(coatItem.draw(p, c));
  if (hairItem.back) out.push(hairItem.back(p, c));

  out.push(p.path(ellipse(74, 70, 17, 19), c.skin)); // head
  out.push(p.path(ellipse(57, 72, 3.6, 5), skinDark)); // ear
  if (hairItem.front) out.push(hairItem.front(p, c));
  if (hatItem) out.push(hatItem.draw(p, c));

  // Face: the same on every costume.
  out.push(`<path d="M 78 62 Q 83 59.5 88 62" fill="none" stroke="${dark(c.hair, 0.1)}" stroke-width="1.9" stroke-linecap="round"/>`);
  out.push(p.path(ellipse(91, 73, 2.6, 2.4), c.skin));
  out.push(`<ellipse cx="83" cy="68" rx="${n(4.4 * big)}" ry="${n(5 * big)}" fill="#fff"/>`);
  out.push(`<circle cx="84" cy="68.4" r="${n(3 * big)}" fill="${c.eyes}"/><circle cx="84.4" cy="68.4" r="${n(1.5 * big)}" fill="#0b1a26"/><circle cx="85.4" cy="66.6" r="${n(1 * big)}" fill="#fff"/>`);
  out.push(`<path d="M 82 80 Q 86.5 83.5 91 80" fill="none" stroke="${dark(c.skin, 0.55)}" stroke-width="1.5" stroke-linecap="round"/>`);
  out.push('<circle cx="79" cy="77" r="4" fill="#ff7a7a" opacity=".22"/>');

  // Front arm and hand holding the rod, then the reel in front of the hand.
  out.push(p.path(capsule(88, 104, 114, 119, 6.5), light(coatItem.sleeve ?? '#d55e00', 0.08)));
  out.push(p.path(ellipse(116, 119, 5.5, 5.5), c.skin));
  out.push((poleItem.reel ?? (() => p.path(ellipse(108, 124, 4.5, 4.5), '#b0b8bf')))(p, c));

  return { defs: p.defs(), body: out.join('') };
}

/** A standalone picture of the angler (the customize screen, the gallery, menu art). */
export function anglerPicture(look, { viewBox = '24 22 150 170', dock = false, label = 'Your angler' } = {}) {
  const { defs, body } = anglerParts(look, { dock, line: false });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="${label}"><defs>${defs}</defs>${body}</svg>`;
}
