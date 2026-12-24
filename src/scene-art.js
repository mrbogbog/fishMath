// Procedural scene art in the Arcade Pop style (STYLE.md): hard color bands, thick outlines.
// Pure: returns SVG markup (to be placed inside an <svg> using the scene's coordinate system).
// Deterministic: the same scene config always gives the same picture.

import { createRng } from './rng.js';
import { CHAR_ROD_TIP, CHAR_FLOOR } from './art.js';
import { anglerParts } from './angler.js';

const n = (v) => Math.round(v * 10) / 10;
const OUTLINE = '#1b2a35';
const SW = 3;
const EX = 1200; // how far the background reaches past the play area on each side and above, so wide or tall windows have no empty edges
const line = `stroke="${OUTLINE}" stroke-width="${SW}" stroke-linejoin="round" stroke-linecap="round"`;

/** Where the angler is drawn: transform and the resulting rod tip, from scene.angler. */
export function anglerPlacement(scene) {
  const { scale: k, feetX, deckY } = scene.angler;
  const tx = feetX - CHAR_FLOOR.x * k;
  const ty = deckY - CHAR_FLOOR.y * k;
  return { tx, ty, k, rodTip: { x: n(tx + CHAR_ROD_TIP.x * k), y: n(ty + CHAR_ROD_TIP.y * k) } };
}

function cloud(x, y, s) {
  const dur = 50 + ((x * 7 + y * 3) % 40);
  return (
    `<g class="drift" style="animation-duration:${dur}s;animation-delay:-${(x * 5) % 40}s">` +
    `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" ${line}>` +
    `<ellipse cx="0" cy="0" rx="34" ry="12"/><ellipse cx="-18" cy="-8" rx="18" ry="12"/><ellipse cx="12" cy="-12" rx="22" ry="14"/></g>` +
    `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff"><ellipse cx="0" cy="0" rx="32" ry="10"/></g></g>`
  );
}

function wavePath(width, y, wavelength, amp) {
  let d = `M -${wavelength} ${y}`;
  for (let x = -wavelength; x < width + wavelength; x += wavelength) {
    d += ` q ${wavelength / 4} ${-amp} ${wavelength / 2} 0 t ${wavelength / 2} 0`;
  }
  return d + ` L ${width + wavelength} ${y + 14} L -${wavelength} ${y + 14} Z`;
}

/** A hill silhouette: smooth rolling ground (two sine waves) that continues as far as the art reaches. */
function hills(surfaceY, x0, x1, { base, a1, k1, p1, a2, k2, p2 }, fill) {
  const pts = [];
  for (let x = x0; x <= x1; x += 10) {
    const y = surfaceY - (base + a1 * Math.sin(x / k1 + p1) + a2 * Math.sin(x / k2 + p2));
    pts.push(`${x} ${n(y)}`);
  }
  return `<path d="M ${x0} ${surfaceY} L ${pts.join(' L ')} L ${x1} ${surfaceY} Z" fill="${fill}" ${line}/>`;
}

/** Sky, water, seabed, and waves. Draw this first, behind the fish. */
export function sceneBackgroundSvg(scene) {
  const { width: W, surfaceY: S, floorY: F } = scene;
  const H = F + 40; // the art's bottom edge: the base scene's height, or deeper when the window is tall
  const rng = createRng(20240601);
  const out = [];

  // Sky and water as hard bands (cel shading), no smooth gradients.
  out.push(`<rect x="${-EX}" y="${-EX}" width="${W + 2 * EX}" height="${S + EX}" fill="#8fe3ff"/><rect x="${-EX}" y="${n(S * 0.55)}" width="${W + 2 * EX}" height="${n(S * 0.45)}" fill="#c4f1ff"/>`);
  const wh = H - S;
  const bands = [['#2fc9ff', 0], ['#2b9bff', 0.22], ['#2b6fe8', 0.5], ['#4b3fd0', 0.78]];
  bands.forEach(([c, f], i) => {
    const y0 = S + wh * f;
    const y1 = i + 1 < bands.length ? S + wh * bands[i + 1][1] : H + EX;
    out.push(`<rect x="${-EX}" y="${n(y0)}" width="${W + 2 * EX}" height="${n(y1 - y0 + 1)}" fill="${c}"/>`);
  });

  // Sun, clouds, outlined hills.
  out.push(`<circle cx="880" cy="52" r="28" fill="#ffe14d" ${line}/>`);
  out.push(cloud(520, 44, 1), cloud(720, 74, 0.7), cloud(90, 36, 0.8));
  out.push(hills(S, -EX, W + EX, { base: 40, a1: 26, k1: 150, p1: 1, a2: 9, k2: 61, p2: 2 }, '#4fdc8a'));
  out.push(hills(S, -EX, W + EX, { base: 20, a1: 10, k1: 120, p1: 3, a2: 5, k2: 47, p2: 0.5 }, '#2fb36a'));

  // Hard-edged light shafts.
  for (const [x, w] of [[120, 70], [420, 110], [700, 80], [880, 60]]) {
    out.push(`<polygon points="${x},${S} ${x + w},${S} ${x + w * 2.2},${F} ${x + w * 0.6},${F}" fill="#fff" opacity="0.07"/>`);
  }

  // Seabed: outlined sand with a lit top band, rocks, pebbles, reeds.
  const sand = `M${-EX} ${F - 10} L0 ${F - 10} Q 250 ${F - 34} 500 ${F - 14} T ${W} ${F - 22} L ${W + EX} ${F - 22} L ${W + EX} ${H + EX} L ${-EX} ${H + EX} Z`;
  out.push(`<path d="${sand}" fill="#e8c36f" ${line}/>`);
  out.push(`<path d="M${-EX} ${F + 26} L0 ${F + 26} Q 250 ${F + 6} 500 ${F + 22} T ${W} ${F + 14} L ${W + EX} ${F + 14} L ${W + EX} ${H + EX} L ${-EX} ${H + EX} Z" fill="#c99a4b"/>`);
  for (let i = 0; i < 6; i++) {
    const x = 60 + rng() * (W - 120);
    const rx = 18 + rng() * 26;
    const y = F + 2 + rng() * 22;
    out.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(rx * 0.55)}" fill="#8f7fe0" ${line}/>`);
    out.push(`<ellipse cx="${n(x - rx * 0.25)}" cy="${n(y - rx * 0.2)}" rx="${n(rx * 0.4)}" ry="${n(rx * 0.14)}" fill="#fff" opacity="0.4"/>`);
  }
  for (let i = 0; i < 14; i++) {
    out.push(`<circle cx="${n(rng() * W)}" cy="${n(F + 4 + rng() * 30)}" r="${n(2 + rng() * 3)}" fill="#f6dc9a"/>`);
  }
  for (let i = 0; i < 9; i++) {
    const x = 40 + rng() * (W - 80);
    const h = 50 + rng() * 60;
    const lean = (rng() - 0.5) * 24;
    const d = `M ${n(x)} ${F - 6} Q ${n(x + lean)} ${n(F - h * 0.5)} ${n(x + lean * 1.5)} ${n(F - h)}`;
    out.push(`<g class="sway" style="animation-delay:-${(i * 0.7).toFixed(1)}s"><path d="${d}" fill="none" stroke="${OUTLINE}" stroke-width="9" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#2ee6a0" stroke-width="4" stroke-linecap="round"/></g>`);
  }

  // Surface waves (the .wave group is animated sideways by CSS).
  out.push(`<g transform="translate(-1200 0)"><g class="wave"><path d="${wavePath(W + 2 * EX, S, 60, 6)}" fill="#7fe8ff" stroke="${OUTLINE}" stroke-width="2.5"/></g></g>`);
  return out.join('');
}

/** The dock and the angler (wearing `look`), with the rod ending at scene.hook.rodTip. Draw in front of the water. */
export function anglerSvg(scene, look) {
  const S = scene.surfaceY;
  const deck = scene.angler.deckY;
  const out = [];
  out.push(`<rect x="30" y="${S - 4}" width="12" height="96" fill="#6b3f1d" ${line}/><rect x="206" y="${S - 4}" width="12" height="96" fill="#6b3f1d" ${line}/>`);
  out.push(`<rect x="${-EX}" y="${deck}" width="${250 + EX}" height="16" fill="#ffb347" ${line}/>`);
  out.push(`<rect x="${-EX}" y="${deck + 9}" width="${250 + EX}" height="7" fill="#d9822b"/>`);
  for (const x of [50, 100, 150, 200]) out.push(`<line x1="${x}" y1="${deck}" x2="${x}" y2="${deck + 16}" stroke="${OUTLINE}" stroke-width="2"/>`);
  out.push(`<rect x="${-EX}" y="${deck}" width="${250 + EX}" height="16" fill="none" ${line}/>`);

  const { tx, ty, k } = anglerPlacement(scene);
  const { defs, body } = anglerParts(look, { dock: false, line: false });
  out.push(`<defs>${defs}</defs><g class="idle"><g transform="translate(${n(tx)} ${n(ty)}) scale(${k})">${body}</g></g>`);
  return out.join('');
}
