// The dress-up screen: a preview of the angler, tabs for each slot, and a grid of items (or color swatches).
// Pure: returns HTML. game.js wires the clicks (every control carries data-* attributes).

import { SLOTS, COLOR_KEYS, PALETTES, EVERYTHING, itemsFor, findItem, isUnlocked, nextUnlock } from './cosmetics.js';
import { anglerPicture } from './angler.js';

/** Which part of the angler each slot's tiles zoom in on. */
const TILE_VIEW = { hair: '8 14 124 112', hat: '28 0 100 88', coat: '26 62 104 104', boots: '6 118 152 80', pole: '84 24 118 112' };

/** A small picture of one item worn on the given look (used for unlock messages). */
export function itemPreviewSvg(look, slot, id) {
  const base = slot === 'hair' ? { ...look, items: { ...look.items, hat: null } } : look;
  return anglerPicture({ ...base, items: { ...base.items, [slot]: id } }, { viewBox: TILE_VIEW[slot], label: findItem(slot, id)?.name ?? '' });
}

const wearing = (look, slot, id) => ({ ...look, items: { ...look.items, [slot]: id } });
const isNew = (item, stars, seenStars) => item.stars > seenStars && item.stars <= stars;

/** @param {{look: object, stars: number, seenStars: number, tab: string, progress: {into: number, need: number, fraction: number}, unlockAll?: boolean}} s */
export function customizeHtml({ look, stars, seenStars, tab, progress, unlockAll = false }) {
  const open = unlockAll ? EVERYTHING : stars; // what counts as unlocked
  const tabs = [...SLOTS.map((s) => ({ id: s.id, label: s.label })), { id: 'colors', label: 'Colors' }];
  const tabButtons = tabs
    .map((t) => {
      const fresh = t.id !== 'colors' && itemsFor(t.id).some((i) => isNew(i, stars, seenStars));
      return `<button type="button" role="tab" class="tab" data-tab="${t.id}" aria-selected="${t.id === tab}" ${t.id === tab ? '' : 'tabindex="-1"'}>${t.label}${fresh ? ' <span class="badge" aria-label="new items">NEW</span>' : ''}</button>`;
    })
    .join('');

  const next = unlockAll ? null : nextUnlock(stars);
  const nextText = next
    ? `Next: ${next.item.name} at ${next.item.stars} stars (${next.item.stars - stars} to go)`
    : unlockAll ? 'Everything is unlocked.' : 'You have unlocked everything. Wow!';
  const preview = `<div class="dress-preview"><div class="dress-art">${anglerPicture(look, { viewBox: '24 22 150 170' })}</div>`
    + `<p class="dress-stars"><span aria-hidden="true">\u2605</span> <b>${stars}</b> ${stars === 1 ? 'star' : 'stars'}</p>`
    + `<div class="xp-row"><div class="xpbar big" role="progressbar" aria-label="Experience toward the next star" aria-valuemin="0" aria-valuemax="${progress.need}" aria-valuenow="${progress.into}"><i style="width:${Math.round(progress.fraction * 100)}%"></i></div><span class="xp-text">${progress.into} / ${progress.need} XP</span></div>`
    + `<p class="note">${nextText}</p>`
    + '</div>';

  // The tabs, then a dice button (a random outfit) just after Colors, then Done at the end of the same row.
  const row = `<div class="tabrow"><div role="tablist" class="tabs" aria-label="What to change">${tabButtons}</div>`
    + '<button type="button" class="tab-dice" data-action="random" aria-label="Surprise me! Wear a random outfit" data-tip="Surprise me!"><svg aria-hidden="true" width="26" height="26"><use href="#i-dice"/></svg></button>'
    + '<button type="button" id="customizeDone" class="done-btn">Done</button></div>';
  return `${preview}<div class="dress-main">${row}`
    + `<div role="tabpanel" class="tab-panel" aria-label="${tabs.find((t) => t.id === tab)?.label ?? ''}">${tab === 'colors' ? colorsHtml(look) : itemsHtml(look, open, stars, seenStars, tab)}</div></div>`;
}

function itemsHtml(look, open, stars, seenStars, slotId) {
  const slot = SLOTS.find((s) => s.id === slotId);
  if (!slot) return '';
  const view = TILE_VIEW[slotId];
  const tiles = [];
  if (slot.optional) {
    const on = look.items[slotId] === null;
    tiles.push(`<button type="button" class="tile${on ? ' on' : ''}" data-slot="${slotId}" data-item="" aria-pressed="${on}" aria-label="No ${slot.label.toLowerCase()}"><span class="tile-art none" aria-hidden="true">\u2205</span><span class="tile-name">None</span><span class="tile-sub">${on ? 'Wearing' : 'Free'}</span></button>`);
  }
  for (const item of itemsFor(slotId)) {
    const unlocked = isUnlocked(item, open);
    const on = look.items[slotId] === item.id;
    const fresh = unlocked && isNew(item, stars, seenStars);
    // Hair is shown without a hat so you can see it.
    const tileLook = wearing(slotId === 'hair' ? wearing(look, 'hat', null) : look, slotId, item.id);
    const sub = !unlocked ? `\u2605 ${item.stars} to unlock` : on ? 'Wearing' : item.stars === 0 ? 'Free' : 'Unlocked';
    const label = `${item.name}${unlocked ? (on ? ', wearing' : '') : `, locked, needs ${item.stars} stars`}`;
    tiles.push(
      `<button type="button" class="tile${on ? ' on' : ''}${unlocked ? '' : ' locked'}" data-slot="${slotId}" data-item="${item.id}" aria-pressed="${on}" ${unlocked ? '' : 'aria-disabled="true"'} aria-label="${label}">`
      + `${fresh ? '<span class="tile-new">NEW</span>' : ''}<span class="tile-art" aria-hidden="true">${anglerPicture(tileLook, { viewBox: view })}</span>`
      + `<span class="tile-name">${item.name}</span><span class="tile-sub">${sub}</span></button>`,
    );
  }
  return `<div class="tiles">${tiles.join('')}</div>`;
}

function colorsHtml(look) {
  return COLOR_KEYS.map(({ id, label }) => {
    const swatches = PALETTES[id]
      .map((c) => {
        const on = look.colors[id] === c.hex;
        return `<button type="button" class="swatch${on ? ' on' : ''}" data-color="${id}" data-hex="${c.hex}" aria-pressed="${on}" aria-label="${label}: ${c.name}" title="${c.name}" style="background:${c.hex}"></button>`;
      })
      .join('');
    return `<div class="color-row"><div class="color-label" id="cl-${id}">${label}</div><div class="swatches" role="group" aria-labelledby="cl-${id}">${swatches}</div></div>`;
  }).join('');
}
