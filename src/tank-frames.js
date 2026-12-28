// Frames for the fish tank: the glass border drawn around the water. Pure: each frame draws SVG.
//
// HOW TO ADD ONE: append an object to FRAMES.
//   { id: 'my-frame', name: 'My Frame', stars: 40, pad: { l, t, r, b }, draw: (c) => '<svg markup>' }
// `pad` is how much room the frame takes around the 400 x 250 water, in tank units. `draw` gets
// c = { id, W, H, l, t, r, b } where W x H is the whole frame and the water is the rectangle at (l, t) of
// size 400 x 250. Draw only the frame itself (a ring around the water); a little ornament may reach into the
// water at the edges. `stars` is how many stars unlock it (the first is the free default). Frames never change
// how the game plays.

const n = (v) => Math.round(v * 100) / 100;
const INK = '#1b2a35';
const WATER_W = 400;
const WATER_H = 250; // the usual water height; a tall (portrait) screen stretches it (see frameLayout)

/** A ring: the outer rounded rectangle with the water window cut out of it. */
function ring(c, { rOut = 20, rIn = 6, inset = 0, fill, stroke = 'none', sw = 0, extra = '' }) {
  const rect = (x, y, w, h, r) => `M ${n(x + r)} ${n(y)} H ${n(x + w - r)} Q ${n(x + w)} ${n(y)} ${n(x + w)} ${n(y + r)} V ${n(y + h - r)} Q ${n(x + w)} ${n(y + h)} ${n(x + w - r)} ${n(y + h)} H ${n(x + r)} Q ${n(x)} ${n(y + h)} ${n(x)} ${n(y + h - r)} V ${n(y + r)} Q ${n(x)} ${n(y)} ${n(x + r)} ${n(y)} Z`;
  const d = `${rect(inset, inset, c.W - inset * 2, c.H - inset * 2, rOut)} ${rect(c.l, c.t, WATER_W, c.wh, rIn)}`;
  return `<path d="${d}" fill="${fill}" fill-rule="evenodd" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;
}
const windowRect = (c, r, stroke, sw, extra = '') => `<rect x="${c.l}" y="${c.t}" width="${WATER_W}" height="${c.wh}" rx="${r}" fill="none" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;
const grad = (id, stops, vertical = true, extra = '') =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 1}" ${extra}>${stops.map(([o, col]) => `<stop offset="${o}" stop-color="${col}"/>`).join('')}</linearGradient>`;
const glow = (id, dev) => `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${dev}"/></filter>`;
const dot = (x, y, r, fill, w = 1.4) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const stroked = (d, color, w, outline = INK) => `<path d="${d}" fill="none" stroke="${outline}" stroke-width="${w + 3}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const poly = (...pts) => `M ${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join(' L ')} Z`;
/** A gear with teeth. */
function gear(cx, cy, r, teeth, fill, hub = '#6b4a1a') {
  const pts = [];
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth;
    const rr = i % 2 ? r * 0.82 : r;
    const a2 = a + Math.PI / (teeth * 2);
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)], [cx + rr * Math.cos(a2), cy + rr * Math.sin(a2)]);
  }
  return `<path d="${poly(...pts)}" fill="${fill}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>${dot(cx, cy, r * 0.5, hub, 1.6)}${dot(cx, cy, r * 0.18, '#e8c872', 1.2)}`;
}

export const FRAMES = [
  // A: thick black glass bezel (the default)
  { id: 'bezel', name: 'Black Glass', stars: 0, pad: { l: 20, t: 20, r: 20, b: 20 },
    draw: (c) => `<defs>${grad(`${c.id}g`, [[0, '#2c2c46'], [0.6, '#07070f'], [1, '#1c1c30']], false)}</defs>`
      + ring(c, { rOut: 24, rIn: 8, fill: `url(#${c.id}g)`, stroke: '#3a3a58', sw: 3 })
      + windowRect(c, 8, '#000000', 4) + windowRect(c, 8, 'rgba(255,255,255,.18)', 1.5, `transform="translate(0 -1)"`)
      + `<rect x="${c.l + 8}" y="6" width="110" height="5" rx="2.5" fill="rgba(255,255,255,.35)"/><rect x="${c.W - c.l - 36}" y="${c.H - 12}" width="30" height="5" rx="2.5" fill="rgba(255,255,255,.22)"/>`
      + `<path d="${poly([c.l, c.t], [c.l + 150, c.t], [c.l + 60, c.t + c.wh], [c.l, c.t + c.wh])}" fill="#ffffff" opacity=".07"/>` },
  // B: smoked glass with metal corner brackets
  { id: 'smoked', name: 'Smoked Glass', stars: 2, pad: { l: 18, t: 18, r: 18, b: 18 },
    draw: (c) => `<defs>${grad(`${c.id}g`, [[0, '#3c3c56'], [1, '#0a0a14']], true, 'gradientTransform="rotate(30 .5 .5)"')}</defs>`
      + ring(c, { rOut: 16, rIn: 4, fill: `url(#${c.id}g)`, stroke: '#8a8aa8', sw: 4, inset: 2 }) + windowRect(c, 4, '#05050c', 3)
      + Array.from({ length: 14 }, (_, i) => `<path d="M ${c.l + i * 34 - 20} ${c.t + c.wh} L ${c.l + i * 34 + 30} ${c.t}" stroke="#ffffff" stroke-width="9" opacity=".05"/>`).join('')
      + [[c.l - 2, c.t - 2, 1, 1], [c.W - c.r + 2, c.t - 2, -1, 1], [c.l - 2, c.H - c.b + 2, 1, -1], [c.W - c.r + 2, c.H - c.b + 2, -1, -1]]
        .map(([x, y, sx, sy]) => `<path d="M ${x} ${y + sy * 34} V ${y + sy * 10} Q ${x} ${y} ${x + sx * 10} ${y} H ${x + sx * 34}" fill="none" stroke="#cfd0e6" stroke-width="6" stroke-linecap="round"/>`).join('') },
  // C: the hood with an LED light bar, and the heavy base
  { id: 'hood', name: 'Hood and Stand', stars: 4, pad: { l: 16, t: 34, r: 16, b: 28 },
    draw: (c) => `<defs>${grad(`${c.id}lid`, [[0, '#34344c'], [1, '#0a0a14']])}${grad(`${c.id}led`, [[0, '#7ae7ff'], [0.5, '#ffffff'], [1, '#7ae7ff']], false)}${glow(`${c.id}b`, 4)}</defs>`
      + ring(c, { rOut: 12, rIn: 2, fill: '#0a0a14', stroke: '#05050c', sw: 3, inset: 1 })
      + `<rect x="2" y="2" width="${c.W - 4}" height="${c.t - 4}" rx="10" fill="url(#${c.id}lid)" stroke="#05050c" stroke-width="3"/>`
      + `<rect x="${c.l + 30}" y="${c.t - 14}" width="${WATER_W - 60}" height="7" rx="3.5" fill="#7ae7ff" filter="url(#${c.id}b)" opacity=".9"/><rect x="${c.l + 30}" y="${c.t - 14}" width="${WATER_W - 60}" height="7" rx="3.5" fill="url(#${c.id}led)"/>`
      + `<rect x="2" y="${c.H - c.b}" width="${c.W - 4}" height="${c.b - 2}" rx="8" fill="#14141f" stroke="#05050c" stroke-width="3"/><rect x="${c.l + 20}" y="${c.H - c.b + 7}" width="${WATER_W - 40}" height="4" rx="2" fill="#2c2c40"/>`
      + windowRect(c, 2, '#3a3a58', 3) },
  // D: neon trim
  { id: 'neon', name: 'Neon Trim', stars: 6, pad: { l: 15, t: 15, r: 15, b: 15 },
    draw: (c) => `<defs>${glow(`${c.id}b`, 5)}</defs>`
      + ring(c, { rOut: 26, rIn: 16, fill: '#06060d', stroke: '#1d1d33', sw: 3, inset: 1 })
      + windowRect(c, 16, '#2ee6c5', 7, `filter="url(#${c.id}b)" opacity=".85"`) + windowRect(c, 16, '#2ee6c5', 3) + windowRect(c, 16, '#c8fff4', 1) },
  // Exotic frames (high star levels)
  { id: 'coral', name: 'Coral Reef', stars: 12, pad: { l: 26, t: 26, r: 26, b: 28 },
    draw: (c) => {
      const base = ring(c, { rOut: 30, rIn: 12, fill: '#ff8f7a', stroke: INK, sw: 3, inset: 2 }) + windowRect(c, 12, '#a8324a', 3);
      const speck = Array.from({ length: 34 }, (_, i) => dot(10 + ((i * 47) % (c.W - 20)), i % 2 ? c.H - 12 - ((i * 3) % 7) : 10 + ((i * 5) % 8), 2.4 + (i % 3) * 0.6, i % 3 ? '#ffd0b8' : '#ff5c6c', 1)).join('');
      const branch = (x, y, dir, color) => stroked(`M ${x} ${y} q ${dir * 6} -18 ${dir * 2} -34 M ${x + dir * 3} ${y - 18} q ${dir * 16} -4 ${dir * 22} -20 M ${x + dir * 2} ${y - 28} q ${dir * -12} -6 ${dir * -16} -22`, color, 5);
      const fan = (x, y, color) => `<path d="M ${x - 24} ${y} Q ${x - 34} ${y - 40} ${x} ${y - 52} Q ${x + 34} ${y - 40} ${x + 24} ${y} Z" fill="${color}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M ${x} ${y} V ${y - 46} M ${x} ${y - 6} L ${x - 17} ${y - 38} M ${x} ${y - 6} L ${x + 17} ${y - 38}" stroke="#a8324a" stroke-width="1.6" fill="none"/>`;
      const brain = (x, y) => `<path d="M ${x - 26} ${y} Q ${x - 28} ${y - 30} ${x} ${y - 30} Q ${x + 28} ${y - 30} ${x + 26} ${y} Z" fill="#ffb3c6" stroke="${INK}" stroke-width="2.4"/><path d="M ${x - 17} ${y - 6} q 5 -12 10 -2 q 6 -14 13 -2 q 5 -10 9 -2" stroke="#e0647f" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      const tubes = (x, y) => [0, 1, 2].map((i) => `<rect x="${x + i * 11 - 14}" y="${y - 30 + i * 8 - (i === 1 ? 10 : 0)}" width="9" height="${30 - i * 8 + (i === 1 ? 10 : 0)}" rx="4.5" fill="${['#ffd23f', '#ffb347', '#ffd23f'][i]}" stroke="${INK}" stroke-width="2"/><ellipse cx="${x + i * 11 - 9.5}" cy="${y - 30 + i * 8 - (i === 1 ? 10 : 0)}" rx="3.6" ry="1.8" fill="#8f5d0a"/>`).join('');
      const star = (x, y, r) => `<path d="${poly(...Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? r * 0.45 : r; return [x + rr * Math.cos(a), y + rr * Math.sin(a)]; }))}" fill="#ff9f43" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`;
      return base + speck + branch(40, c.H - 8, 1, '#ff5c8a') + branch(c.W - 40, c.H - 8, -1, '#ff7a3d') + fan(c.W / 2 - 70, c.H - 4, '#ff7ab8') + brain(c.W / 2 + 72, c.H - 4) + tubes(c.l + 30, c.H - 4) + tubes(c.W - 70, c.H - 4)
        + stroked(`M 60 ${c.t} q 10 -18 22 -4 q 8 -16 20 -2`, '#ff5c8a', 4) + stroked(`M ${c.W - 120} ${c.t} q 10 -16 22 -2 q 10 -16 22 -2`, '#c46bff', 4) + star(c.W / 2, 14, 11) + star(14, c.H / 2 + 20, 8) + star(c.W - 14, c.H / 2 - 30, 8);
    } },
  { id: 'pirate', name: 'Pirate Galleon', stars: 16, pad: { l: 28, t: 34, r: 28, b: 28 },
    draw: (c) => {
      const planks = Array.from({ length: 6 }, (_, i) => `<path d="M 2 ${6 + i * 6.6} H ${c.W - 2}" stroke="#4a2c14" stroke-width="1.4" opacity=".6"/>`).join('')
        + Array.from({ length: 7 }, (_, i) => `<path d="M ${2 + i * 14} ${c.H - 22} v 18" stroke="#4a2c14" stroke-width="1.3" opacity=".5"/>`).join('');
      const rivets = (xs, y) => xs.map((x) => dot(x, y, 2.6, '#cfd0e6', 1.2)).join('');
      const rope = `<path d="M ${c.l} ${c.t - 3} H ${c.l + WATER_W}" stroke="#e8d3a0" stroke-width="6" stroke-dasharray="6 4" stroke-linecap="butt"/><path d="M ${c.l} ${c.t + c.wh + 3} H ${c.l + WATER_W}" stroke="#e8d3a0" stroke-width="6" stroke-dasharray="6 4"/><path d="M ${c.l - 3} ${c.t} V ${c.t + c.wh}" stroke="#e8d3a0" stroke-width="6" stroke-dasharray="6 4"/><path d="M ${c.l + WATER_W + 3} ${c.t} V ${c.t + c.wh}" stroke="#e8d3a0" stroke-width="6" stroke-dasharray="6 4"/>`;
      const hole = (x, y) => `${dot(x, y, 13, '#b8863b', 2.4)}${dot(x, y, 8.5, '#1b3a5a', 1.8)}<path d="M ${x - 5} ${y - 3} q 4 -4 8 -1" stroke="#ffffff" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".8"/>`;
      const skull = `<g transform="translate(${c.W / 2} 16)"><path d="M -22 -8 L 22 8 M 22 -8 L -22 8" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M -22 -8 L 22 8 M 22 -8 L -22 8" stroke="#f1ead8" stroke-width="3.6" stroke-linecap="round"/><path d="M -10 6 L -10 -6 Q -12 -16 0 -17 Q 12 -16 10 -6 L 10 6 Z" fill="#f1ead8" stroke="${INK}" stroke-width="2"/>${dot(-4.5, -6, 2.8, INK, 0)}${dot(4.5, -6, 2.8, INK, 0)}<path d="M -1.5 0 H 1.5 L 0 3 Z" fill="${INK}"/></g>`;
      return ring(c, { rOut: 12, rIn: 3, fill: '#8a4f22', stroke: INK, sw: 3, inset: 2 }) + planks + rope + windowRect(c, 3, '#3b1f0c', 3)
        + rivets([14, 40, c.W - 40, c.W - 14, c.W / 2 - 60, c.W / 2 + 60], 20) + rivets([14, 40, c.W - 40, c.W - 14], c.H - 12) + rivets([14], c.H / 2) + rivets([c.W - 14], c.H / 2)
        + hole(15, 17) + hole(c.W - 15, 17) + hole(15, c.H - 15) + hole(c.W - 15, c.H - 15) + skull
        + `<path d="M ${c.l + 40} ${c.H - 8} h 30 M ${c.W - c.r - 70} ${c.H - 8} h 30" stroke="#ffe14d" stroke-width="3" stroke-linecap="round"/>`;
    } },
  { id: 'steampunk', name: 'Steampunk Brass', stars: 20, pad: { l: 30, t: 34, r: 30, b: 30 },
    draw: (c) => {
      const pipe = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#c98a36" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#ffd98a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="translate(-1.5 -1.5)"/>`;
      const rivets = (pts) => pts.map(([x, y]) => dot(x, y, 2.4, '#ffe9b0', 1)).join('');
      const gauge = `<g transform="translate(${c.W / 2} 17)">${dot(0, 0, 14, '#c98a36', 2.2)}${dot(0, 0, 10, '#f6efd8', 1.6)}<path d="M -6 4 L 4 -6" stroke="#b5352a" stroke-width="2" stroke-linecap="round"/>${dot(0, 0, 1.8, INK, 0)}<path d="M -8 -4 l 1.6 1 M 0 -9 v 2 M 8 -4 l -1.6 1" stroke="${INK}" stroke-width="1.3"/></g>`;
      const steam = [[c.W - 52, 6], [c.W - 46, 0]].map(([x, y], i) => `<circle cx="${x}" cy="${y + 8}" r="${5 + i * 2}" fill="#ffffff" opacity=".6"><animate attributeName="cy" values="${y + 14};${y - 4}" dur="${2.4 + i}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".7;0" dur="${2.4 + i}s" repeatCount="indefinite"/></circle>`).join('');
      return `<defs>${grad(`${c.id}g`, [[0, '#e0a64a'], [0.5, '#a8702a'], [1, '#6b4a1a']], true)}</defs>`
        + ring(c, { rOut: 14, rIn: 3, fill: `url(#${c.id}g)`, stroke: INK, sw: 3, inset: 2 }) + windowRect(c, 3, '#3b2610', 4) + windowRect(c, 3, '#ffe9b0', 1, 'opacity=".5"')
        + pipe(`M ${c.l - 10} ${c.H - c.b + 14} H 30 q -14 0 -14 -14 V 80`) + pipe(`M ${c.W - c.r + 10} ${c.t + 30} V ${c.H - 40} q 0 14 -14 14 H ${c.W - 80}`)
        + gear(24, 24, 20, 10, '#d9a04a') + gear(c.W - 24, c.H - 24, 20, 10, '#d9a04a') + gear(c.W - 20, 54, 11, 8, '#b8863b') + gear(20, c.H - 52, 11, 8, '#b8863b') + gear(52, 12, 8, 7, '#c98a36')
        + gauge + steam + rivets([[70, c.H - 10], [110, c.H - 10], [c.W - 110, 10], [c.W - 150, 10], [c.W / 2 - 40, c.H - 10], [c.W / 2 + 40, c.H - 10]]);
    } },
  { id: 'atlantis', name: 'Atlantis Gold', stars: 26, pad: { l: 28, t: 40, r: 28, b: 28 },
    draw: (c) => {
      const pearls = (y, x0, x1) => Array.from({ length: Math.floor((x1 - x0) / 16) }, (_, i) => `<circle cx="${x0 + 8 + i * 16}" cy="${y}" r="5" fill="#fff6e0" stroke="${INK}" stroke-width="1.4"/><circle cx="${x0 + 6 + i * 16}" cy="${y - 1.6}" r="1.4" fill="#ffffff"/>`).join('');
      const shell = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M -14 8 Q -18 -14 0 -18 Q 18 -14 14 8 Z" fill="#ffc4d8" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M -8 8 L -7 -10 M 0 8 V -14 M 8 8 L 7 -10" stroke="#e88aab" stroke-width="1.4" fill="none"/></g>`;
      const trident = `<g transform="translate(${c.W / 2} 26)"><path d="M 0 16 V -10 M -10 -8 Q -10 2 0 2 Q 10 2 10 -8 M -10 -8 V -16 M 10 -8 V -16 M 0 -10 V -20" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M 0 16 V -10 M -10 -8 Q -10 2 0 2 Q 10 2 10 -8 M -10 -8 V -16 M 10 -8 V -16 M 0 -10 V -20" stroke="#ffe14d" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${dot(0, 22, 4, '#59f0ff', 1.4)}</g>`;
      return `<defs>${grad(`${c.id}g`, [[0, '#ffe99a'], [0.5, '#d9a321'], [1, '#8f6410']])}</defs>`
        + ring(c, { rOut: 22, rIn: 8, fill: `url(#${c.id}g)`, stroke: INK, sw: 3, inset: 2 }) + windowRect(c, 8, '#6b4a10', 4) + windowRect(c, 8, '#fff3b0', 1.4, 'opacity=".7"')
        + [c.l + 30, c.W - c.r - 30].map((x) => `<rect x="${x - 7}" y="4" width="14" height="${c.t - 6}" rx="3" fill="#ffe99a" stroke="${INK}" stroke-width="2"/>`).join('')
        + pearls(c.H - 12, c.l + 40, c.W - c.r - 40)
        + shell(20, c.H - 20, 0.9) + shell(c.W - 20, c.H - 20, 0.9) + shell(18, 26, 0.7) + shell(c.W - 18, 26, 0.7) + trident
        + dot(c.l + 70, 20, 5.5, '#59f0ff', 1.6) + dot(c.W - c.r - 70, 20, 5.5, '#ff6bd6', 1.6);
    } },
];

export const findFrame = (id) => FRAMES.find((f) => f.id === id) ?? null;

/** Where the water sits inside a frame, and how big the whole thing is (tank units). */
export function frameLayout(id, extra = 0) {
  const f = findFrame(id) ?? FRAMES[0];
  const { l, t, r, b } = f.pad;
  const wh = WATER_H + Math.max(0, extra); // `extra` makes the water taller, for tall screens; the border keeps its size
  const W = WATER_W + l + r;
  const H = wh + t + b;
  return { id: f.id, W, H, wh, l, t, r, b, left: (l / W) * 100, top: (t / H) * 100, width: (WATER_W / W) * 100, height: (wh / H) * 100 };
}

/** The frame as an SVG. With `water`, the water is painted inside it too (for tiles and previews). */
export function frameSvg(id, { water = false, uid = id, extra = 0 } = {}) {
  const f = findFrame(id) ?? FRAMES[0];
  const lay = frameLayout(f.id, extra);
  const c = { ...lay, id: `fr-${uid}` };
  const bg = water
    ? `<defs><linearGradient id="${c.id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ee0ff"/><stop offset=".6" stop-color="#2b7bff"/><stop offset="1" stop-color="#4b2bd9"/></linearGradient></defs><rect x="${lay.l}" y="${lay.t}" width="${WATER_W}" height="${lay.wh}" fill="url(#${c.id}w)"/>`
    : '';
  return `<svg viewBox="0 0 ${lay.W} ${lay.H}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${f.name} frame">${bg}${f.draw(c)}</svg>`;
}
