// The aquarium: which caught fish live in the player's tank, how the tank looks, and how the fish swim in it.
// Pure: no DOM, and randomness is injected. See TODO.md, Stage 6b.
//
// tank = {
//   fish:  { [speciesId]: count }    // how many of each caught species swim in the tank
//   items: { decor, plants, bubbler, sand }   // ids from tank-items.js (decor and plants may be null)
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
export const GROWTH_PER_MEAL = 1.1; // a fish grows by 10% each time it eats fish food
export const GROWTH_MAX = 3; // up to three times its size
export const COFFEE_CHANCE = 0.15; // fifteen drops in a hundred are a cup of coffee
export const COFFEE_SECONDS = 5;
export const COFFEE_SPEED = 12; // twelve times as fast (1200%)
export const FOOD_MAX = 10;
export const TANK_PX_PER_UNIT = 0.3; // fish are drawn at this scale in tank units (the tank is 400 units wide)

export const tankItems = (slot) => TANK_ITEMS[slot] ?? [];
export const findTankItem = (slot, id) => tankItems(slot).find((i) => i.id === id) ?? null;

export function defaultTank() {
  return { fish: {}, items: { ...DEFAULT_TANK_ITEMS } };
}

/** Validate a saved tank. Unknown species and item ids and junk numbers fall back to the defaults. */
export function sanitizeTank(raw, validSpeciesIds) {
  const out = defaultTank();
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, n] of Object.entries(raw.fish && typeof raw.fish === 'object' ? raw.fish : {})) {
    if ((!validSpeciesIds || validSpeciesIds.includes(id)) && Number.isInteger(n) && n > 0) out.fish[id] = Math.min(n, MAX_SLOTS);
  }
  for (const slot of TANK_SLOTS) {
    const id = raw.items?.[slot.id];
    if (findTankItem(slot.id, id)) out.items[slot.id] = id;
    else if (slot.optional && id === null) out.items[slot.id] = null;
  }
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

/**
 * Make the tank legal for what the player has: only caught species, no more fish than slots, only unlocked decorations.
 * The tank never stocks itself: the player places their own first fish.
 */
export function fitTank(tank, { collection, stars, slots }) {
  const fish = {};
  let room = slots;
  for (const id of Object.keys(tank.fish)) {
    if (!collection.counts[id]) continue;
    const n = Math.min(tank.fish[id], room);
    if (n > 0) {
      fish[id] = n;
      room -= n;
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
  return { ...tank, fish };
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

/** The drawn size of a fish in tank units. `growth` is how much it has grown from eating (1 = normal). */
export function tankFishBox(species, growth = 1) {
  const { width, height } = fishSize(species, { pxPerUnit: TANK_PX_PER_UNIT });
  return { w: width * growth, h: height * growth };
}

/** The fish to put in the water: one swimmer per fish in the tank, spread out left to right. */
export function createTankFish(tank, speciesById, rng, floorY = FLOOR_Y) {
  const list = [];
  let uid = 1;
  for (const [id, count] of Object.entries(tank.fish)) {
    const species = speciesById[id];
    if (!species) continue;
    for (let i = 0; i < count; i++) {
      const { w, h } = tankFishBox(species);
      list.push({
        uid: uid++,
        speciesId: id,
        x: w / 2 + rng() * Math.max(1, TANK_W - w),
        y: placeY(rng(), h, floorY),
        dir: rng() < 0.5 ? -1 : 1,
        targetY: placeY(rng(), h, floorY),
        timer: 2 + rng() * 4,
        phase: rng() * Math.PI * 2,
        growth: 1, // grows by 10% for every meal of fish food
        boost: 0, // seconds left of coffee-fuelled speed
        vx: 0,
        vy: 0,
      });
    }
  }
  return list;
}

const swimLimits = (h, floorY = FLOOR_Y) => {
  const lo = WATER_TOP + h / 2 + 4;
  const hi = floorY - h / 2 - 2;
  return hi > lo ? [lo, hi] : [(lo + hi) / 2, (lo + hi) / 2]; // a fish bigger than the water just floats in the middle
};
const placeY = (u, h, floorY = FLOOR_Y) => {
  const [lo, hi] = swimLimits(h, floorY);
  return lo + u * (hi - lo);
};

const SPEED_UNITS = 0.45; // game swim speed (pixels per second) to tank units per second
export const EAT_SECONDS = 0.6; // a fish stops this long over each piece of food
const FOOD_RUSH = 3; // fish dash toward food (three times their cruising speed)
const MOUTH_REACH = 16; // how far from the mouth a piece of food still counts as eaten (plus a share of the fish's size)

/** Which kind of thing a click drops: usually fish food, one time in ten a cup of coffee. */
export const pickFoodKind = (rng) => (rng() < COFFEE_CHANCE ? 'coffee' : 'food');

/**
 * Move one fish for `dt` seconds. At the walls it turns around. With food around it swims to the closest piece and eats it.
 * - Fish food: the fish grows by 10% and carries on swimming.
 * - Coffee: the fish zooms around at twelve times its speed for five seconds, bouncing off every wall.
 * Returns the moved fish and the id of the food it ate (if any).
 * @param {{rng: () => number, food: {id: number, x: number, y: number, kind: string}[]}} ctx
 */
export function stepTankFish(fish, species, ctx, dt) {
  const { w, h } = tankFishBox(species, fish.growth ?? 1);
  const half = w / 2;
  const base = (species.swim?.speed ?? 45) * SPEED_UNITS;
  const [lo, hi] = swimLimits(h, ctx.floorY ?? FLOOR_Y);
  let { x, y, dir, targetY, timer, phase, boost = 0, vx = 0, vy = 0 } = fish;
  let growth = fish.growth ?? 1;
  phase += dt * (1.5 + base / 40);

  if (fish.eatT > 0) {
    // Busy with one piece of food: the fish holds still while the food shakes, then the meal takes effect.
    const eatT = fish.eatT - dt;
    if (eatT > 0) return { fish: { ...fish, eatT, phase }, eaten: null, started: null };
    const done = { ...fish, eatT: 0, eatId: null, eatKind: null, phase };
    if (fish.eatKind === 'food') {
      done.growth = Math.min(GROWTH_MAX, growth * GROWTH_PER_MEAL);
    } else if (fish.eatKind === 'coffee') {
      done.boost = COFFEE_SECONDS;
      const angle = (0.25 + ctx.rng() * 0.9) * (ctx.rng() < 0.5 ? 1 : -1); // mostly sideways, a little up or down
      const v = base * COFFEE_SPEED;
      done.vx = Math.cos(angle) * v * (ctx.rng() < 0.5 ? 1 : -1);
      done.vy = Math.sin(angle) * v;
    }
    return { fish: done, eaten: fish.eatId, started: null };
  }

  if (boost > 0) {
    // Coffee: fly around and bounce off all four walls.
    boost -= dt;
    x += vx * dt;
    y += vy * dt;
    if (x < half) { x = half; vx = Math.abs(vx); }
    if (x > TANK_W - half) { x = TANK_W - half; vx = -Math.abs(vx); }
    if (y < lo) { y = lo; vy = Math.abs(vy); }
    if (y > hi) { y = hi; vy = -Math.abs(vy); }
    if (vx !== 0) dir = vx > 0 ? 1 : -1;
    if (boost <= 0) { boost = 0; targetY = y; timer = 1; }
    return { fish: { ...fish, x, y, dir, targetY, timer, phase, boost, vx, vy }, eaten: null };
  }

  let target = null;
  for (const f of ctx.food) {
    if (f.grace > 0 || f.eating) continue; // just dropped (not edible yet), or already being eaten
    if (!target || Math.abs(f.x - x) + Math.abs(f.y - y) < Math.abs(target.x - x) + Math.abs(target.y - y)) target = f;
  }
  let go = base;
  let climb = (12 + base * 0.5) * dt;
  if (target) {
    if (Math.abs(target.x - x) > 3) dir = target.x > x ? 1 : -1;
    targetY = target.y;
    go = base * FOOD_RUSH;
    climb *= FOOD_RUSH * 1.5;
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

  if (climb) {
    const want = target ? Math.min(Math.max(targetY, lo), hi) : targetY;
    y += Math.max(-climb, Math.min(climb, want - y));
    y += target ? 0 : Math.sin(phase) * 3 * dt;
  }
  y = Math.min(Math.max(y, lo), hi);

  let eaten = null;
  let kind = null;
  if (target) {
    const mouthX = x + dir * half * 0.8;
    for (const f of ctx.food) {
      if (!(f.grace > 0) && !f.eating && Math.abs(f.x - mouthX) < MOUTH_REACH + half * 0.4 && Math.abs(f.y - y) < MOUTH_REACH + h * 0.5) {
        eaten = f.id;
        kind = f.kind ?? 'food';
        break;
      }
    }
  }
  if (eaten !== null) {
    // Start the meal: stop, and let the food shake for a moment before it is gone (see EAT_SECONDS).
    return { fish: { ...fish, x, y, dir, targetY, timer, phase, growth, boost, vx, vy, eatT: EAT_SECONDS, eatId: eaten, eatKind: kind }, eaten: null, started: eaten };
  }
  return { fish: { ...fish, x, y, dir, targetY, timer, phase, growth, boost, vx, vy }, eaten: null, started: null };
}

/** Step every fish; a piece of food is eaten by the first fish that reaches it. */
export function stepTank(fishList, speciesById, ctx, dt) {
  let food = ctx.food;
  const next = fishList.map((f) => {
    const res = stepTankFish(f, speciesById[f.speciesId], { ...ctx, food }, dt);
    if (res.started !== null) food = food.map((p) => (p.id === res.started ? { ...p, eating: true } : p));
    if (res.eaten !== null) food = food.filter((p) => p.id !== res.eaten);
    return res.fish;
  });
  return { fish: next, food };
}

// --- Fish food ---

/** Drop a pinch of food from the top of the tank at x (up to FOOD_MAX at once; the oldest goes when full). */
export function dropFood(food, x, id, kind = 'food') {
  const px = Math.min(TANK_W - 6, Math.max(6, x));
  const next = [...food, { id, kind, x: px, y: WATER_TOP, age: 0, grace: FOOD_GRACE, settled: false, seed: (id * 2.7) % 6.28 }];
  return next.length > FOOD_MAX ? next.slice(next.length - FOOD_MAX) : next;
}

export const FOOD_GRACE = 2; // seconds a fresh drop is inedible, so it is not eaten the instant it lands
const FOOD_FALL = 26; // units per second
const FOOD_LIFE = 2; // seconds food may sit on the sand before it drifts back to the top of the tank to fall again
export function stepFood(food, dt, floorY = FLOOR_Y) {
  return food.map((f) => {
    if (f.eating) return f; // being eaten: it stays put and shakes
    let { x, y, age, settled } = f;
    const grace = Math.max(0, (f.grace ?? 0) - dt);
    age += dt;
    if (!settled) {
      y += FOOD_FALL * dt;
      x += Math.sin(age * 3 + f.seed) * 4 * dt;
      if (y >= floorY - 2) { y = floorY - 2; settled = true; age = 0; }
    } else if (age > FOOD_LIFE) {
      // Nobody ate it: put it back at the top so the fish get another chance.
      return { ...f, x, y: WATER_TOP, age: 0, grace, settled: false };
    }
    return { ...f, x, y, age, grace, settled };
  });
}
