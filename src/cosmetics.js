// Cosmetics and progression: which items exist, which are unlocked, and what the angler wears.
// Pure. Catching fish earns stars; stars unlock items. Nothing here touches gameplay, and stars never
// depend on how well the math went (a catch is a catch). See TODO.md, Stage 6.

import { ITEMS } from './cosmetic-items.js';

/** The swappable item slots, in the order the dress-up screen shows them. */
export const SLOTS = [
  { id: 'hair', label: 'Hair', optional: false },
  { id: 'hat', label: 'Hat', optional: true },
  { id: 'coat', label: 'Coat', optional: false },
  { id: 'boots', label: 'Boots', optional: false },
  { id: 'pole', label: 'Rod', optional: false },
];

/** Palette choices (all available from the start). Each has a name, so color is never the only label. */
export const PALETTES = {
  skin: [
    { hex: '#ffdfc4', name: 'Porcelain' }, { hex: '#f2c9a0', name: 'Peach' }, { hex: '#e8b896', name: 'Sand' }, { hex: '#c68b59', name: 'Tan' },
    { hex: '#a8693f', name: 'Caramel' }, { hex: '#8d5a3c', name: 'Brown' }, { hex: '#6b4226', name: 'Chestnut' }, { hex: '#4a2c1a', name: 'Espresso' },
  ],
  hair: [
    { hex: '#1c1410', name: 'Black' }, { hex: '#3b2314', name: 'Dark brown' }, { hex: '#5a3a22', name: 'Brown' }, { hex: '#8a5a2b', name: 'Light brown' },
    { hex: '#b5452a', name: 'Red' }, { hex: '#e8d9a0', name: 'Blond' }, { hex: '#cfcfd6', name: 'Silver' }, { hex: '#ff7ab8', name: 'Pink' },
    { hex: '#3fa9f5', name: 'Blue' }, { hex: '#2ee6a0', name: 'Green' },
  ],
  eyes: [
    { hex: '#3b7ea1', name: 'Blue' }, { hex: '#4a2c17', name: 'Brown' }, { hex: '#4f8f4f', name: 'Green' }, { hex: '#6a4a8f', name: 'Violet' },
    { hex: '#6b6b6b', name: 'Gray' }, { hex: '#2f8f6a', name: 'Teal' }, { hex: '#d9822b', name: 'Amber' }, { hex: '#1c1410', name: 'Black' },
  ],
};
export const COLOR_KEYS = [
  { id: 'skin', label: 'Skin' },
  { id: 'hair', label: 'Hair' },
  { id: 'eyes', label: 'Eyes' },
];

/** The look a new player starts with: the first starter of each list. */
export function defaultLook() {
  return {
    colors: { skin: '#f2c9a0', hair: '#5a3a22', eyes: '#3b7ea1' },
    items: { hair: 'short', hat: 'bucket', coat: 'jacket', boots: 'brown-boots', pole: 'wood' },
  };
}

export const itemsFor = (slot) => ITEMS[slot] ?? [];
export const findItem = (slot, id) => itemsFor(slot).find((i) => i.id === id) ?? null;
export const isUnlocked = (item, stars) => stars >= item.stars;

/** Validate a saved look. Unknown ids and colors fall back to the defaults (a hat may be none). */
export function sanitizeLook(raw) {
  const out = defaultLook();
  if (!raw || typeof raw !== 'object') return out;
  for (const key of Object.keys(out.colors)) {
    const hex = raw.colors?.[key];
    if (PALETTES[key].some((c) => c.hex === hex)) out.colors[key] = hex;
  }
  for (const slot of SLOTS) {
    const id = raw.items?.[slot.id];
    if (findItem(slot.id, id)) out.items[slot.id] = id;
    else if (slot.optional && id === null) out.items[slot.id] = null;
  }
  return out;
}

/** Swap out anything the player has not unlocked (for example after resetting a player). */
export function fitLook(look, stars) {
  const out = { colors: { ...look.colors }, items: { ...look.items } };
  const starter = defaultLook().items;
  for (const slot of SLOTS) {
    const item = findItem(slot.id, out.items[slot.id]);
    if (out.items[slot.id] !== null && (!item || !isUnlocked(item, stars))) out.items[slot.id] = starter[slot.id];
  }
  return out;
}

/** Wear an item if the player has unlocked it (null takes off an optional item such as the hat). */
export function equip(look, slot, id, stars) {
  const def = SLOTS.find((s) => s.id === slot);
  if (!def) return look;
  if (id === null) return def.optional ? { ...look, items: { ...look.items, [slot]: null } } : look;
  const item = findItem(slot, id);
  if (!item || !isUnlocked(item, stars)) return look;
  return { ...look, items: { ...look.items, [slot]: id } };
}

/** Choose a color from the palette. */
export function setColor(look, key, hex) {
  if (!PALETTES[key]?.some((c) => c.hex === hex)) return look;
  return { ...look, colors: { ...look.colors, [key]: hex } };
}

/** What counts as "everything unlocked" when a parent turns on Unlock all. */
export const EVERYTHING = 1e6;

/**
 * Experience earned so far: every catch is worth the experience of its fish's size (bigger fish are worth more).
 * A pure function of the collection, so it can never drift out of step with it.
 * @param {{counts: Record<string, number>}} collection
 * @param {{id: string, sizeClass: string}[]} roster
 * @param {{xpPerSize: Record<string, number>}} progression
 */
export function experienceFromCollection(collection, roster, progression) {
  let total = 0;
  for (const species of roster) total += (collection.counts[species.id] ?? 0) * (progression.xpPerSize[species.sizeClass] ?? 1);
  return total;
}

/** Turn experience into a star level, plus how far along the next one is. */
export function starProgress(xp, progression) {
  const need = progression.xpPerStar;
  const stars = Math.floor(xp / need);
  const into = xp - stars * need;
  return { xp, stars, into, need, fraction: into / need };
}

/** Star level for a collection. Items unlock at star levels, never directly from a single catch. */
export function starsFromCollection(collection, roster, progression) {
  return starProgress(experienceFromCollection(collection, roster, progression), progression).stars;
}

/** A random outfit from everything unlocked (colors stay as they are). */
export function randomOutfit(look, stars, rng = Math.random) {
  const items = { ...look.items };
  for (const slot of SLOTS) {
    const open = itemsFor(slot.id).filter((i) => isUnlocked(i, stars));
    if (open.length) items[slot.id] = open[Math.floor(rng() * open.length) % open.length].id;
  }
  return { ...look, items };
}

/** Everything that became available when the star total went from `before` to `after`. */
export function newlyUnlocked(before, after) {
  const out = [];
  for (const slot of SLOTS) {
    for (const item of itemsFor(slot.id)) if (item.stars > before && item.stars <= after) out.push({ slot: slot.id, item });
  }
  return out.sort((a, b) => a.item.stars - b.item.stars);
}

/** The next item to aim for: the cheapest one still locked, or null when everything is unlocked. */
export function nextUnlock(stars) {
  let best = null;
  for (const slot of SLOTS) {
    for (const item of itemsFor(slot.id)) if (item.stars > stars && (!best || item.stars < best.item.stars)) best = { slot: slot.id, item };
  }
  return best;
}
