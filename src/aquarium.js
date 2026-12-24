// The aquarium: which caught fish live in the player's tank, how the tank looks, and how the fish swim in it.
// Pure: no DOM, and randomness is injected. See TODO.md, Stage 6b.
//
// tank = {
//   fish:  { [speciesId]: count }    // how many of each caught species swim in the tank
//   size:  50..300                   // fish size in percent of normal
//   speed: 50..300                   // fish speed in percent of normal
//   items: { decor, plants, bubbler, sand }   // ids from tank-items.js (decor and plants may be null)
//   touched: boolean                 // false until the player picks fish themselves; until then the tank restocks itself
// }
//
// Stars unlock tank decorations exactly like outfits (the same star curve), and every three star levels
// add one more fish slot. Nothing here changes how the game plays.

import { TANK_ITEMS, TANK_SLOTS, DEFAULT_TANK_ITEMS } from './tank-items.js';
import { fishSize } from './fish-render.js';

export const TANK_W = 400;
export const TANK_H = 250;
export const FLOOR_Y = 226; // where the sand starts
export const WATER_TOP = 10;

export const BASE_SLOTS = 3; // fish slots at the start
export const STARS_PER_SLOT = 3; // one more slot every three star levels
export const MAX_SLOTS = 30;
export const SCALE_MIN = 50;
export const SCALE_MAX = 300; // "up to 300%"
export const SCALE_STEP = 5;
export const FOOD_MAX = 10;
export const TANK_PX_PER_UNIT = 0.3; // fish are drawn at this scale in tank units (the tank is 400 units wide)

export const tankItems = (slot) => TANK_ITEMS[slot] ?? [];
export const findTankItem = (slot, id) => tankItems(slot).find((i) => i.id === id) ?? null;

export function defaultTank() {
  return { fish: {}, size: 100, speed: 100, items: { ...DEFAULT_TANK_ITEMS }, touched: false };
}

const clampScale = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 100;
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, Math.round(n / SCALE_STEP) * SCALE_STEP));
};

/** Validate a saved tank. Unknown species and item ids and junk numbers fall back to the defaults. */
export function sanitizeTank(raw, validSpeciesIds) {
  const out = defaultTank();
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, n] of Object.entries(raw.fish && typeof raw.fish === 'object' ? raw.fish : {})) {
    if ((!validSpeciesIds || validSpeciesIds.includes(id)) && Number.isInteger(n) && n > 0) out.fish[id] = Math.min(n, MAX_SLOTS);
  }
  out.size = clampScale(raw.size ?? 100);
  out.speed = clampScale(raw.speed ?? 100);
  for (const slot of TANK_SLOTS) {
    const id = raw.items?.[slot.id];
    if (findTankItem(slot.id, id)) out.items[slot.id] = id;
    else if (slot.optional && id === null) out.items[slot.id] = null;
  }
  out.touched = raw.touched === true;
  return out;
}

// --- Slots ---

/** How many fish the tank holds at a star level. */
export const tankSlots = (stars) => Math.min(MAX_SLOTS, BASE_SLOTS + Math.floor(Math.max(0, stars) / STARS_PER_SLOT));

/** Progress toward the next fish slot, counting the part of a star already earned. */
export function slotProgress(stars, starFraction = 0) {
  const slots = tankSlots(stars);
  const full = slots >= MAX_SLOTS;
  const into = (Math.max(0, stars) % STARS_PER_SLOT) + starFraction;
  return {
    slots,
    full,
    nextAtStars: full ? null : (Math.floor(stars / STARS_PER_SLOT) + 1) * STARS_PER_SLOT,
    starsToGo: full ? 0 : STARS_PER_SLOT - (stars % STARS_PER_SLOT),
    fraction: full ? 1 : into / STARS_PER_SLOT,
  };
}

export const fishInTank = (tank) => Object.values(tank.fish).reduce((a, b) => a + b, 0);

// --- Choosing fish ---

/** The species ids caught so far, most-caught first (ties by id, so it is stable). */
function caughtIds(collection) {
  return Object.keys(collection.counts).filter((id) => collection.counts[id] > 0).sort((a, b) => collection.counts[b] - collection.counts[a] || a.localeCompare(b));
}

/**
 * Make the tank legal for what the player has: only caught species, no more fish than slots, only unlocked decorations.
 * Until the player has chosen fish themselves the tank stocks itself, one of each caught species, so it is never empty.
 */
export function fitTank(tank, { collection, stars, slots }) {
  const caught = caughtIds(collection);
  let fish = {};
  if (!tank.touched) {
    for (const id of caught.slice(0, slots)) fish[id] = 1;
  } else {
    let room = slots;
    for (const id of Object.keys(tank.fish)) {
      if (!collection.counts[id]) continue;
      const n = Math.min(tank.fish[id], room);
      if (n > 0) {
        fish[id] = n;
        room -= n;
      }
    }
  }
  const items = { ...tank.items };
  for (const slot of TANK_SLOTS) {
    const item = findTankItem(slot.id, items[slot.id]);
    if (items[slot.id] !== null && (!item || item.stars > stars)) items[slot.id] = DEFAULT_TANK_ITEMS[slot.id];
  }
  return { ...tank, fish, items };
}

/** Set how many of one species swim in the tank (0 removes it). Ignored when it would not fit or the fish was never caught. */
export function setFishCount(tank, speciesId, count, { slots, collection }) {
  if (!collection.counts[speciesId]) return tank;
  const want = Math.max(0, Math.floor(count));
  const others = fishInTank(tank) - (tank.fish[speciesId] ?? 0);
  const n = Math.min(want, Math.max(0, slots - others));
  const fish = { ...tank.fish };
  if (n > 0) fish[speciesId] = n;
  else delete fish[speciesId];
  return { ...tank, fish, touched: true };
}

// --- Look ---

/** Use a decoration, plant, bubbler or sand if unlocked (null removes a decoration or plant). */
export function equipTank(tank, slot, id, stars) {
  const def = TANK_SLOTS.find((s) => s.id === slot);
  if (!def) return tank;
  if (id === null) return def.optional ? { ...tank, items: { ...tank.items, [slot]: null } } : tank;
  const item = findTankItem(slot, id);
  if (!item || item.stars > stars) return tank;
  return { ...tank, items: { ...tank.items, [slot]: id } };
}

/** Set the fish size or speed in percent (clamped to 50 to 300, in steps of 5). */
export function setTankScale(tank, key, percent) {
  if (key !== 'size' && key !== 'speed') return tank;
  return { ...tank, [key]: clampScale(percent) };
}

/** Everything in the tank that became available when stars went from `before` to `after`. */
export function tankUnlocked(before, after) {
  const out = [];
  for (const slot of TANK_SLOTS) {
    for (const item of tankItems(slot.id)) if (item.stars > before && item.stars <= after) out.push({ slot: slot.id, item });
  }
  return out.sort((a, b) => a.item.stars - b.item.stars);
}

/** The next tank item to aim for, or null. */
export function nextTankUnlock(stars) {
  let best = null;
  for (const slot of TANK_SLOTS) {
    for (const item of tankItems(slot.id)) if (item.stars > stars && (!best || item.stars < best.item.stars)) best = { slot: slot.id, item };
  }
  return best;
}

// --- Swimming ---

/** The drawn size of a fish in tank units, with the player's size slider applied. */
export function tankFishBox(species, sizePercent = 100) {
  const { width, height } = fishSize(species, { pxPerUnit: TANK_PX_PER_UNIT });
  const k = sizePercent / 100;
  return { w: width * k, h: height * k };
}

/** The fish to put in the water: one swimmer per fish in the tank, spread out left to right. */
export function createTankFish(tank, speciesById, rng) {
  const list = [];
  let uid = 1;
  for (const [id, count] of Object.entries(tank.fish)) {
    const species = speciesById[id];
    if (!species) continue;
    for (let i = 0; i < count; i++) {
      const { w, h } = tankFishBox(species, tank.size);
      list.push({
        uid: uid++,
        speciesId: id,
        x: w / 2 + rng() * Math.max(1, TANK_W - w),
        y: placeY(rng(), h),
        dir: rng() < 0.5 ? -1 : 1,
        targetY: placeY(rng(), h),
        timer: 2 + rng() * 4,
        phase: rng() * Math.PI * 2,
      });
    }
  }
  return list;
}

const swimLimits = (h) => {
  const lo = WATER_TOP + h / 2 + 4;
  const hi = FLOOR_Y - h / 2 - 2;
  return hi > lo ? [lo, hi] : [(lo + hi) / 2, (lo + hi) / 2]; // a fish bigger than the water just floats in the middle
};
const placeY = (u, h) => {
  const [lo, hi] = swimLimits(h);
  return lo + u * (hi - lo);
};

const SPEED_UNITS = 0.45; // game swim speed (pixels per second) to tank units per second
const FOOD_RUSH = 1.7; // fish hurry toward food
const MOUTH_REACH = 7;

/**
 * Move one fish for `dt` seconds. At the left and right walls it turns around. When there is food it swims to the
 * closest piece and eats it. Returns the moved fish and the ids of any food it ate.
 * @param {{rng: () => number, sizePercent: number, speedPercent: number, food: {id: number, x: number, y: number}[]}} ctx
 */
export function stepTankFish(fish, species, ctx, dt) {
  const { w, h } = tankFishBox(species, ctx.sizePercent);
  const half = w / 2;
  const speed = (species.swim?.speed ?? 45) * SPEED_UNITS * (ctx.speedPercent / 100);
  let { x, y, dir, targetY, timer, phase } = fish;
  phase += dt * (1.5 + speed / 40);

  let target = null;
  for (const f of ctx.food) {
    if (!target || Math.abs(f.x - x) + Math.abs(f.y - y) < Math.abs(target.x - x) + Math.abs(target.y - y)) target = f;
  }
  let go = speed;
  if (target) {
    if (Math.abs(target.x - x) > 3) dir = target.x > x ? 1 : -1;
    targetY = target.y;
    go = speed * FOOD_RUSH;
    if (Math.abs(target.x - x) < 3) go = 0; // lined up: only move up or down
  } else {
    timer -= dt;
    if (timer <= 0) {
      timer = 3 + ctx.rng() * 5;
      targetY = placeY(ctx.rng(), h);
      if (ctx.rng() < 0.2) dir = -dir; // sometimes change their mind
    }
  }

  x += dir * go * dt;
  if (x < half) { x = half; dir = 1; } // turn around at the walls instead of leaving the tank
  if (x > TANK_W - half) { x = TANK_W - half; dir = -1; }

  const [lo, hi] = swimLimits(h);
  const rise = (12 + speed * 0.5) * dt * (target ? FOOD_RUSH : 1);
  const want = target ? Math.min(Math.max(targetY, lo), hi) : targetY;
  y += Math.max(-rise, Math.min(rise, want - y));
  y = Math.min(Math.max(y + (target ? 0 : Math.sin(phase) * 3 * dt), lo), hi);

  const eaten = [];
  const mouthX = x + dir * half * 0.8;
  for (const f of ctx.food) if (Math.abs(f.x - mouthX) < MOUTH_REACH + half * 0.25 && Math.abs(f.y - y) < MOUTH_REACH + h * 0.3) eaten.push(f.id);
  return { fish: { ...fish, x, y, dir, targetY, timer, phase }, eaten };
}

/** Step every fish; a piece of food is eaten by the first fish that reaches it. */
export function stepTank(fishList, speciesById, ctx, dt) {
  let food = ctx.food;
  const next = fishList.map((f) => {
    const res = stepTankFish(f, speciesById[f.speciesId], { ...ctx, food }, dt);
    if (res.eaten.length) food = food.filter((p) => !res.eaten.includes(p.id));
    return res.fish;
  });
  return { fish: next, food };
}

// --- Fish food ---

/** Drop a pinch of food from the top of the tank at x (up to FOOD_MAX at once; the oldest is dropped when full). */
export function dropFood(food, x, id) {
  const px = Math.min(TANK_W - 6, Math.max(6, x));
  const next = [...food, { id, x: px, y: WATER_TOP, age: 0, settled: false, seed: (id * 2.7) % 6.28 }];
  return next.length > FOOD_MAX ? next.slice(next.length - FOOD_MAX) : next;
}

const FOOD_FALL = 26; // units per second
const FOOD_LIFE = 7; // seconds an uneaten flake stays on the sand
export function stepFood(food, dt) {
  const out = [];
  for (const f of food) {
    let { y, age, settled } = f;
    age += dt;
    if (!settled) {
      y += FOOD_FALL * dt;
      if (y >= FLOOR_Y - 2) { y = FLOOR_Y - 2; settled = true; age = 0; }
    }
    if (!(settled && age > FOOD_LIFE)) out.push({ ...f, y, age, settled, x: f.x + (settled ? 0 : Math.sin(age * 3 + f.seed) * 4 * dt) });
  }
  return out;
}
