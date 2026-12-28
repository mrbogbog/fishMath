// HTML for the Aquarium screen: the tank picture, fish slots, sliders, and the tabs of fish and decorations.
// Pure: returns strings. game.js puts them on the page, animates the fish, and wires the clicks
// (every control carries data-* attributes).

import { fishStyledSvg, light, dark } from './art.js';
import { collectionHtml } from './collection-view.js';
import { collectionEntries } from './collection.js';
import { TANK_SLOTS } from './tank-items.js';
import { frameSvg } from './tank-frames.js';
import { TANK_W, TANK_H, FLOOR_Y, tankItems, findTankItem, fishInTank } from './aquarium.js';

const n = (v) => Math.round(v * 100) / 100;
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const INK = '#1b2a35';

// Where things sit in the tank (x of the middle of each item). Decorations, the bubbler and the front plants stand ON TOP of
// the rocks; a second, taller row of plants grows from behind them.
const SPOTS = {
  decor: { x: 278, y: FLOOR_Y + 18, scale: 1 },
  bubbler: { x: 116, y: FLOOR_Y + 20, scale: 1 },
  plantsBack: [
    { x: 12, y: FLOOR_Y + 12, scale: 1.7 }, { x: 74, y: FLOOR_Y + 12, scale: 1.45, flip: true }, { x: 158, y: FLOOR_Y + 12, scale: 1.6 },
    { x: 236, y: FLOOR_Y + 12, scale: 1.4, flip: true }, { x: 332, y: FLOOR_Y + 12, scale: 1.65 }, { x: 392, y: FLOOR_Y + 12, scale: 1.5, flip: true },
  ],
  plantsFront: [{ x: 40, y: FLOOR_Y + 24, scale: 1.5 }, { x: 362, y: FLOOR_Y + 24, scale: 1.5, flip: true }, { x: 198, y: FLOOR_Y + 26, scale: 1.1 }],
};
const place = (markup, { x, y, scale = 1, flip = false }) => `<g transform="translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})">${markup}</g>`;

/**
 * The tank floor: big, chunky, rounded rocks piled in overlapping rows (back row first), each with a highlight and a shaded
 * underside, over a dark base. Every sand item is a different set of rock colors.
 */
export function sandSvg(sand, { rows = 3, gap = 9 } = {}) {
  if (!sand) return '';
  const out = [`<rect x="-4" y="${FLOOR_Y + 8}" width="${TANK_W + 8}" height="${TANK_H * 2}" fill="${dark(sand.base, 0.35)}"/>`];
  const glows = [];
  const sparkles = [];
  let k = 0;
  for (let r = 0; r < rows; r++) {
    const cy = FLOOR_Y + 9 + r * gap;
    for (let i = 0, x = -6 + (r % 2) * 12; x < TANK_W + 14; i++, k++) {
      const rx = 12 + ((k * 7) % 6); // 12 to 17 wide: chunky
      const ry = rx * (0.62 + ((k * 3) % 4) * 0.05);
      const color = k % 5 === 4 ? sand.base : sand.specks[(k + r) % sand.specks.length];
      const px = x + ((k * 11) % 7) - 3;
      const py = cy + ((k * 5) % 5) - 2;
      if (sand.glow && k % 2 === 0) glows.push(`<circle cx="${n(px)}" cy="${n(py)}" r="${n(rx * 1.5)}" fill="${color}" opacity=".25"><animate attributeName="opacity" values=".08;.45;.08" dur="${3 + (k % 4)}s" begin="${-(k % 5)}s" repeatCount="indefinite"/></circle>`);
      out.push(
        `<ellipse cx="${n(px)}" cy="${n(py)}" rx="${rx}" ry="${n(ry)}" fill="${color}" stroke="${INK}" stroke-width="1.8"/>`
        + `<path d="M ${n(px - rx * 0.75)} ${n(py + ry * 0.35)} Q ${n(px)} ${n(py + ry * 1.05)} ${n(px + rx * 0.75)} ${n(py + ry * 0.35)} Q ${n(px)} ${n(py + ry * 0.7)} ${n(px - rx * 0.75)} ${n(py + ry * 0.35)} Z" fill="${dark(color, 0.35)}" opacity=".55"/>`
        + `<ellipse cx="${n(px - rx * 0.3)}" cy="${n(py - ry * 0.35)}" rx="${n(rx * 0.38)}" ry="${n(ry * 0.22)}" fill="${light(color, 0.55)}" opacity=".85"/>`,
      );
      if (sand.sparkle && k % 6 === 0) sparkles.push([px + rx * 0.2, py - ry * 0.1, k]);
      x += rx * 1.55;
    }
  }
  for (const [x, y, i] of sparkles) {
    out.push(`<path d="M ${n(x)} ${n(y - 4)} L ${n(x + 1.4)} ${n(y - 1.4)} L ${n(x + 4)} ${n(y)} L ${n(x + 1.4)} ${n(y + 1.4)} L ${n(x)} ${n(y + 4)} L ${n(x - 1.4)} ${n(y + 1.4)} L ${n(x - 4)} ${n(y)} L ${n(x - 1.4)} ${n(y - 1.4)} Z" fill="#ffffff"><animate attributeName="opacity" values="0;1;0" dur="${2 + (i % 3)}s" begin="${-(i % 5) * 0.6}s" repeatCount="indefinite"/></path>`);
  }
  return glows.join('') + out.join('');
}

/** A steady stream of bubbles rising from (x, y) to the top of the water. Animated by the browser (SVG animation). */
export function bubblesSvg(x, y, colors) {
  const out = [];
  const count = 9;
  for (let i = 0; i < count; i++) {
    const r = 1.8 + (i % 4) * 0.8;
    const dur = 3.2 + (i % 5) * 0.55;
    const color = colors[i % colors.length];
    const sway = 3 + (i % 3) * 2;
    out.push(
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" fill-opacity=".55" stroke="#ffffff" stroke-width="1" stroke-opacity=".9">`
      + `<animate attributeName="cy" values="${y};${WATER_TOP_BUBBLE}" dur="${dur}s" begin="${-(i * dur) / count}s" repeatCount="indefinite"/>`
      + `<animate attributeName="cx" values="${x};${x + sway};${x - sway};${x + sway / 2};${x}" dur="${dur}s" begin="${-(i * dur) / count}s" repeatCount="indefinite"/>`
      + `<animate attributeName="opacity" values="1;1;0" keyTimes="0;0.8;1" dur="${dur}s" begin="${-(i * dur) / count}s" repeatCount="indefinite"/></circle>`,
    );
  }
  return out.join('');
}
const WATER_TOP_BUBBLE = 14;

/** The tank itself (water, light, decorations, plants, bubbler, sand, bubbles) for a set of chosen items. */
export function tankSceneSvg(items) {
  const decor = findTankItem('decor', items.decor);
  const plants = findTankItem('plants', items.plants);
  const bubbler = findTankItem('bubbler', items.bubbler);
  const sand = findTankItem('sand', items.sand);
  // Back to front: tall plants behind, the rocks, then everything that stands on the rocks.
  const behind = plants ? `<g opacity=".8">${SPOTS.plantsBack.map((spot) => place(plants.draw(), spot)).join('')}</g>` : '';
  const onSand = [
    decor ? place(decor.draw(), SPOTS.decor) : '',
    bubbler ? place(bubbler.draw(), SPOTS.bubbler) : '',
    plants ? SPOTS.plantsFront.map((spot) => place(plants.draw(), spot)).join('') : '',
  ].join('');
  const stream = bubbler ? bubblesSvg(SPOTS.bubbler.x + bubbler.mouth.x, SPOTS.bubbler.y + bubbler.mouth.y, bubbler.bubbles) : '';
  return `<svg viewBox="0 0 ${TANK_W} ${TANK_H}" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" overflow="visible" role="img" aria-hidden="true">`
    + `<defs><linearGradient id="tkWater" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${TANK_H}"><stop offset="0" stop-color="#3ee0ff"/><stop offset=".6" stop-color="#2b7bff"/><stop offset="1" stop-color="#4b2bd9"/></linearGradient></defs>`
    + `<rect x="-4" y="-3000" width="${TANK_W + 8}" height="${TANK_H + 3000}" fill="url(#tkWater)"/>`
    + '<path d="M 60 0 L 110 0 L 70 230 L 20 230 Z M 190 0 L 215 0 L 190 230 L 160 230 Z M 300 0 L 340 0 L 330 230 L 290 230 Z" fill="#ffffff" opacity=".07"/>'
    + behind + sandSvg(sand) + onSand + stream + '</svg>';
}

/** One tank item pictured on its own (for tiles and unlock messages). */
export function tankItemSvg(slot, id) {
  const item = findTankItem(slot, id);
  if (!item) return '';
  if (slot === 'frame') return frameSvg(id, { water: true, uid: `tile-${id}` });
  if (slot === 'sand') return `<svg viewBox="100 ${FLOOR_Y + 2} 100 75" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${escapeHtml(item.name)}">${sandSvg(item, { rows: 6, gap: 11 })}</svg>`;
  const bubbles = slot === 'bubbler' ? `<g opacity=".9">${[[6, -66, 3], [12, -80, 2.4], [4, -94, 3.4]].map(([dx, dy, r]) => `<circle cx="${item.mouth.x + dx - 6}" cy="${item.mouth.y + dy + 40}" r="${r}" fill="${item.bubbles[0]}" fill-opacity=".6" stroke="#fff" stroke-width="1"/>`).join('')}</g>` : '';
  return `<svg viewBox="-60 -110 120 116" role="img" aria-label="${escapeHtml(item.name)}">`
    + `<ellipse cx="0" cy="2" rx="46" ry="5" fill="#e8cf9a" stroke="${INK}" stroke-width="1.6"/>${item.draw()}${bubbles}</svg>`;
}

const ico = (id) => `<svg aria-hidden="true" width="20" height="20"><use href="#${id}"/></svg>`;

/** The fixed frame of the screen: the tank fills it, with a few buttons over the corners and an edit sheet that slides up. */
export function aquariumShellHtml() {
  return '<div class="aq-hud"><button type="button" class="aq-pill" id="aqPill" aria-controls="aqSheet" aria-label="Fish in the tank. Open the tank editor"></button>'
    + `<div class="aq-btns"><button type="button" id="aqEdit" aria-expanded="false" aria-controls="aqSheet">${ico('i-castle')}<span>Edit tank</span></button>`
    + `<button type="button" class="secondary" id="aquariumDone"><svg aria-hidden="true" width="20" height="20"><use href="#i-rod"/></svg><span>Back to fishing</span></button></div></div>`
    + '<div class="aq-stage" id="aqStage"><div class="tank-frame" id="tankFrame"><div class="tank" id="tank" tabindex="0" role="group" aria-label="Your fish tank. Click it to drop fish food.">'
    + '<div id="tankScene"></div><div id="tankFish"></div></div><div class="frame-art" id="frameArt" aria-hidden="true"></div>'
    + '<p class="aq-hint tutor" id="aqHint" hidden></p>'
    + '</div></div>'
    + '<div class="aq-sheet" id="aqSheet" role="region" aria-label="Edit your tank" hidden>'
    + '<div class="aq-sheet-head"><div id="aqSlots"></div>'
    + `<div class="aq-head-btns"><button type="button" id="aqSheetClose">${ico('i-check')}<span>Done</span></button>`
    + `<button type="button" class="secondary" id="aqReset">${ico('i-back')}<span>Reset fish size</span></button></div></div>`
    + '<div role="tablist" class="tabs" id="aqTabs" aria-label="Aquarium"></div><div id="aqPanel"></div></div>';
}

/** The small slot counter that stays on the tank. */
export function pillHtml({ used, slots }) {
  return `${ico('i-fish')} <b>${used} / ${slots}</b> <span class="pill-label">fish</span>`;
}

/** The fish slots: how many are used, and the bar toward the next one. */
export function slotsHtml({ used, progress }) {
  const shown = Math.min(progress.slots, 15);
  const pips = Array.from({ length: shown }, (_, i) => `<span class="pip${i < used ? ' full' : ''}"></span>`).join('')
    + (progress.slots > shown ? '<span class="pip-more">+</span>' : '')
    + (progress.full ? '' : '<span class="pip next" title="Next slot"></span>');
  const text = progress.full ? 'Your tank has every slot it can have. Wow!' : `Next fish slot at ${progress.nextAtStars} stars (${progress.starsToGo} to go)`;
  return `<div class="aq-slots"><div class="aq-slots-head">${ico('i-fish')} <span>Fish in tank</span> <b id="aqUsed">${used} / ${progress.slots}</b></div>`
    + `<div class="pips" aria-hidden="true">${pips}</div>`
    + `<div class="xp-row"><div class="xpbar big" role="progressbar" aria-label="Progress to the next fish slot" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress.fraction * 100)}"><i style="width:${Math.round(progress.fraction * 100)}%"></i></div></div>`
    + `<p class="note">${text}</p></div>`;
}

const TAB_ICONS = { fish: 'i-fish', decor: 'i-anchor', plants: 'i-leaf', bubbler: 'i-bubbles', sand: 'i-rocks', frame: 'i-frame', collection: 'i-book' };
export function aquariumTabsHtml(tab) {
  const tabs = [{ id: 'fish', label: 'Fish' }, ...TANK_SLOTS.map((s) => ({ id: s.id, label: s.label })), { id: 'collection', label: 'Collection' }];
  return tabs.map((t) => `<button type="button" role="tab" class="tab" data-tab="${t.id}" aria-selected="${t.id === tab}" ${t.id === tab ? '' : 'tabindex="-1"'}>${ico(TAB_ICONS[t.id])}<span>${t.label}</span></button>`).join('');
}

/** @param {{tab: string, tank: object, collection: object, roster: object[], stars: number, open: number, slots: number}} s */
export function aquariumPanelHtml({ tab, tank, collection, roster, stars, open, slots }) {
  const label = tab === 'fish' ? 'Fish' : tab === 'collection' ? 'Collection' : TANK_SLOTS.find((s) => s.id === tab)?.label ?? '';
  const body = tab === 'fish' ? fishHtml(tank, collection, roster, slots) : tab === 'collection' ? collectionHtml(collection, roster) : itemsHtml(tank, tab, stars, open);
  return `<div role="tabpanel" class="tab-panel" aria-label="${label}">${body}</div>`;
}

function fishHtml(tank, collection, roster, slots) {
  const entries = collectionEntries(collection, roster).filter((e) => e.discovered);
  if (!entries.length) return '<p class="note">Catch a fish and it can live in your tank!</p>';
  const used = fishInTank(tank);
  const cards = entries.map(({ species }) => {
    const count = tank.fish[species.id] ?? 0;
    const art = fishStyledSvg(species, 'arcade', { pxPerUnit: 0.4 });
    return `<div class="fcard${count ? ' on' : ''}"><div class="coll-art">${art}</div><div class="coll-name">${escapeHtml(species.name)}</div>`
      + `<div class="counter" role="group" aria-label="${escapeHtml(species.name)} in tank">`
      + `<button type="button" class="ct-btn" data-fish="${escapeHtml(species.id)}" data-dir="-1" aria-label="Fewer ${escapeHtml(species.name)}" ${count ? '' : 'disabled'}>\u2212</button>`
      + `<span class="ct-num" aria-live="polite">${count}</span>`
      + `<button type="button" class="ct-btn" data-fish="${escapeHtml(species.id)}" data-dir="1" aria-label="More ${escapeHtml(species.name)}" ${used >= slots ? 'disabled' : ''}>+</button></div></div>`;
  });
  const note = used >= slots ? 'Your tank is full. Remove a fish or earn stars for another slot.' : `You can add ${slots - used} more fish. Uncaught fish are in the Collection tab.`;
  return `<p class="note">${note}</p><div class="coll-grid fish-grid">${cards.join('')}</div>`;
}

function itemsHtml(tank, slotId, stars, open) {
  const slot = TANK_SLOTS.find((s) => s.id === slotId);
  if (!slot) return '';
  const tiles = [];
  if (slot.optional) {
    const on = tank.items[slotId] === null;
    tiles.push(`<button type="button" class="tile${on ? ' on' : ''}" data-tank-slot="${slotId}" data-item="" aria-pressed="${on}" aria-label="No ${slot.label.toLowerCase()}"><span class="tile-art none" aria-hidden="true">\u2205</span><span class="tile-name">None</span><span class="tile-sub">${on ? 'In the tank' : 'Free'}</span></button>`);
  }
  for (const item of tankItems(slotId)) {
    const unlocked = item.stars <= open;
    const on = tank.items[slotId] === item.id;
    const sub = !unlocked ? `\u2605 ${item.stars} to unlock` : on ? 'In the tank' : item.stars === 0 ? 'Free' : 'Unlocked';
    const aria = `${item.name}${unlocked ? (on ? ', in the tank' : '') : `, locked, needs ${item.stars} stars`}`;
    tiles.push(
      `<button type="button" class="tile${on ? ' on' : ''}${unlocked ? '' : ' locked'}" data-tank-slot="${slotId}" data-item="${item.id}" aria-pressed="${on}" ${unlocked ? '' : 'aria-disabled="true"'} aria-label="${escapeHtml(aria)}">`
      + `<span class="tile-art" aria-hidden="true">${tankItemSvg(slotId, item.id)}</span><span class="tile-name">${escapeHtml(item.name)}</span><span class="tile-sub">${sub}</span></button>`,
    );
  }
  return `<div class="tiles">${tiles.join('')}</div>`;
}
