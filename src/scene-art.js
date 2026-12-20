// Procedural scene art: sky, water, seabed, dock, and the angler. See overview.md section 8.
// Pure: returns SVG markup (to be placed inside an <svg> using the scene's coordinate system).
// Deterministic: the same scene config always gives the same picture.

import { createRng } from './rng.js';

const n = (v) => Math.round(v * 10) / 10;
const OUTLINE = '#1b2a35';

function cloud(x, y, s) {
  return (
    `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="0.92">` +
    `<ellipse cx="0" cy="0" rx="34" ry="12"/><ellipse cx="-18" cy="-8" rx="18" ry="12"/><ellipse cx="12" cy="-12" rx="22" ry="14"/></g>`
  );
}

function wavePath(width, y, wavelength, amp) {
  let d = `M -${wavelength} ${y}`;
  for (let x = -wavelength; x < width + wavelength; x += wavelength) {
    d += ` q ${wavelength / 4} ${-amp} ${wavelength / 2} 0 t ${wavelength / 2} 0`;
  }
  return d + ` L ${width + wavelength} ${y + 14} L -${wavelength} ${y + 14} Z`;
}

/** Sky, water, seabed, and waves. Draw this first, behind the fish. */
export function sceneBackgroundSvg(scene) {
  const { width: W, height: H, surfaceY: S, floorY: F } = scene;
  const rng = createRng(20240601);
  const out = [];

  out.push(
    `<defs>` +
      `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ed0ee"/><stop offset="1" stop-color="#e6f6fd"/></linearGradient>` +
      `<linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a9ccc"/><stop offset="0.55" stop-color="#1c5f82"/><stop offset="1" stop-color="#0e3a52"/></linearGradient>` +
      `<linearGradient id="sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8b97c"/><stop offset="1" stop-color="#a98655"/></linearGradient>` +
      `</defs>`,
  );

  // Sky: sun, clouds, distant hills.
  out.push(`<rect x="0" y="0" width="${W}" height="${S}" fill="url(#sky)"/>`);
  out.push(`<circle cx="880" cy="52" r="46" fill="#FFE88A" opacity="0.35"/><circle cx="880" cy="52" r="28" fill="#FFE27A"/>`);
  out.push(cloud(520, 44, 1), cloud(720, 74, 0.7), cloud(90, 36, 0.8));
  out.push(`<path d="M0 ${S} L0 ${S - 26} Q 150 ${S - 66} 300 ${S - 30} T 620 ${S - 38} T 1000 ${S - 44} L ${W} ${S} Z" fill="#8cc79a"/>`);
  out.push(`<path d="M0 ${S} L0 ${S - 12} Q 200 ${S - 34} 420 ${S - 14} T 800 ${S - 20} T ${W} ${S - 12} L ${W} ${S} Z" fill="#5fa876"/>`);

  // Water body and soft light rays.
  out.push(`<rect x="0" y="${S}" width="${W}" height="${H - S}" fill="url(#water)"/>`);
  for (const [x, w] of [[120, 70], [420, 110], [700, 80], [880, 60]]) {
    out.push(`<polygon points="${x},${S} ${x + w},${S} ${x + w * 2.2},${F} ${x + w * 0.6},${F}" fill="#fff" opacity="0.05"/>`);
  }

  // Seabed: sand, rocks, pebbles, reeds.
  out.push(`<path d="M0 ${F - 10} Q 250 ${F - 34} 500 ${F - 14} T ${W} ${F - 22} L ${W} ${H} L 0 ${H} Z" fill="url(#sand)"/>`);
  for (let i = 0; i < 6; i++) {
    const x = 60 + rng() * (W - 120);
    const rx = 18 + rng() * 26;
    const y = F + 2 + rng() * 22;
    out.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(rx * 0.55)}" fill="#7d8b95" stroke="${OUTLINE}" stroke-width="1.5"/>`);
  }
  for (let i = 0; i < 14; i++) {
    out.push(`<circle cx="${n(rng() * W)}" cy="${n(F + 4 + rng() * 30)}" r="${n(2 + rng() * 3)}" fill="#c4a574"/>`);
  }
  for (let i = 0; i < 9; i++) {
    const x = 40 + rng() * (W - 80);
    const h = 50 + rng() * 60;
    const lean = (rng() - 0.5) * 24;
    out.push(`<path d="M ${n(x)} ${F - 6} Q ${n(x + lean)} ${n(F - h * 0.5)} ${n(x + lean * 1.5)} ${n(F - h)}" fill="none" stroke="#2E7D4F" stroke-width="4" stroke-linecap="round" opacity="0.9"/>`);
  }

  // Surface waves (the .wave group is animated sideways by CSS).
  out.push(`<g class="wave"><path d="${wavePath(W, S, 60, 6)}" fill="#6cc0e6" opacity="0.85"/></g>`);
  out.push(`<line x1="0" y1="${S}" x2="${W}" y2="${S}" stroke="#d9f1fb" stroke-width="1.5" opacity="0.6"/>`);
  return out.join('');
}

/** The dock and the angler, with the rod ending at scene.hook.rodTip. Draw in front of the water. */
export function anglerSvg(scene) {
  const S = scene.surfaceY;
  const tip = scene.hook.rodTip;
  const deck = S - 16; // top of the dock
  const x0 = 170;
  const stroke = `stroke="${OUTLINE}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;
  const out = [];

  // Dock posts (partly under water) then planks.
  out.push(`<rect x="30" y="${S - 4}" width="12" height="96" fill="#5E3F22" opacity="0.8"/><rect x="206" y="${S - 4}" width="12" height="96" fill="#5E3F22" opacity="0.8"/>`);
  out.push(`<rect x="0" y="${deck}" width="250" height="14" fill="#9A6B3A" ${stroke}/>`);
  for (const x of [50, 100, 150, 200]) out.push(`<line x1="${x}" y1="${deck}" x2="${x}" y2="${deck + 14}" stroke="${OUTLINE}" stroke-width="1" opacity="0.5"/>`);

  // Legs, body, head, hat.
  out.push(`<rect x="${x0 - 12}" y="${deck - 24}" width="10" height="24" rx="3" fill="#34495E" ${stroke}/><rect x="${x0 + 2}" y="${deck - 24}" width="10" height="24" rx="3" fill="#34495E" ${stroke}/>`);
  out.push(`<rect x="${x0 - 17}" y="${deck - 56}" width="34" height="36" rx="9" fill="#D55E00" ${stroke}/>`);
  out.push(`<circle cx="${x0 + 1}" cy="${deck - 68}" r="13" fill="#F5CBA7" ${stroke}/>`);
  out.push(`<path d="M ${x0 - 12} ${deck - 75} Q ${x0 + 1} ${deck - 98} ${x0 + 14} ${deck - 75} Z" fill="#F0E442" ${stroke}/><ellipse cx="${x0 + 1}" cy="${deck - 75}" rx="20" ry="4" fill="#F0E442" ${stroke}/>`);
  out.push(`<circle cx="${x0 + 6}" cy="${deck - 68}" r="1.8" fill="${OUTLINE}"/><path d="M ${x0 + 3} ${deck - 62} Q ${x0 + 8} ${deck - 58} ${x0 + 12} ${deck - 63}" fill="none" stroke="${OUTLINE}" stroke-width="1.4" stroke-linecap="round"/>`);

  // Arm and rod.
  out.push(`<path d="M ${x0 + 12} ${deck - 46} L ${x0 + 36} ${deck - 52}" stroke="#F5CBA7" stroke-width="8" stroke-linecap="round"/>`);
  out.push(`<line x1="${x0 + 30}" y1="${deck - 50}" x2="${tip.x}" y2="${tip.y}" stroke="#5E3F22" stroke-width="3.2" stroke-linecap="round"/>`);
  out.push(`<circle cx="${x0 + 34}" cy="${deck - 50}" r="5" fill="#B0B8BF" ${stroke}/>`);
  return out.join('');
}
