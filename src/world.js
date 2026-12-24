// The game world: a pond of fish, the hook, and the rules connecting them.
// See overview.md sections 3 and 4. No DOM. The only impurity is the injected rng.
//
// World state is never mutated; every function returns a new world.

import { fishCollider } from './fish-render.js';
import { createHook, stepHook, hookBounds } from './hook.js';
import { createSwimmer, stepSwimmer, isOffscreen } from './swim.js';
import { playRange } from './camera.js';

const weightOf = (s, scene) => scene.rarityWeights[s.rarity] * (scene.sizeWeights?.[s.sizeClass] ?? 1);

/** Pick one species: weighted by rarity and size (small fish are most common), skipping species at their cap. */
function pickOne(roster, scene, counts, rng) {
  const open = roster.filter((s) => (counts.get(s.id) ?? 0) < scene.maxPerSpecies[s.rarity]);
  if (!open.length) return null;
  const total = open.reduce((sum, s) => sum + weightOf(s, scene), 0);
  let roll = rng() * total;
  const species = open.find((s) => (roll -= weightOf(s, scene)) < 0) ?? open[open.length - 1];
  counts.set(species.id, (counts.get(species.id) ?? 0) + 1);
  return species;
}

/** Pick the starting fish. */
function pickSpecies(roster, scene, rng) {
  const counts = new Map();
  const picks = [];
  while (picks.length < scene.fishCount) {
    const s = pickOne(roster, scene, counts, rng);
    if (!s) break;
    picks.push(s);
  }
  return picks;
}

const PATTERN_SPEED = { drift: 0.8, sine: 1, dart: 0.85 };

/** The average swimming speed of a fish, used to work out how often new ones must arrive to keep the pond full. */
function meanSpeed(roster, scene) {
  let total = 0;
  let weight = 0;
  for (const s of roster) {
    const w = weightOf(s, scene);
    total += w * s.swim.speed * (PATTERN_SPEED[s.swim.pattern] ?? 1);
    weight += w;
  }
  return total / weight;
}

/** Seconds until the next fish arrives: random, and steered so the pond stays near `fishCount` fish on average. */
function nextSpawnDelay(world, rng) {
  const { scene } = world;
  const r = playRange(scene);
  const crossing = (r.max - r.min + 160) / world.meanSpeed; // seconds for an average fish to cross
  const target = scene.fishCount;
  const swimming = world.fish.filter((f) => f.state === 'swimming').length + (hookedCount(world) ? 1 : 0);
  const mean = (crossing / target) * Math.min(1.6, Math.max(0.4, (swimming + 1) / target));
  return -Math.log(1 - rng()) * mean; // exponential: arrivals are random, not evenly spaced
}
const hookedCount = (world) => world.fish.filter((f) => f.state === 'hooked').length;

/**
 * @param {{roster: object[], scene: object, rng: () => number, assist?: boolean}} options
 */
export function createWorld({ roster, scene, rng, assist = false }) {
  const fish = pickSpecies(roster, scene, rng).map((s, i) => createSwimmer(s, i + 1, scene, rng));
  const world = {
    scene,
    roster,
    speciesById: Object.fromEntries(roster.map((s) => [s.id, s])),
    meanSpeed: meanSpeed(roster, scene),
    time: 0,
    assist,
    hook: createHook(scene.hook),
    fish,
    nextUid: fish.length + 1,
    nextSpawn: 0,
    caught: [], // species ids, in order
  };
  return { ...world, nextSpawn: nextSpawnDelay(world, rng) };
}

/** Does the hook touch this fish? The fish is an ellipse grown by the hook radius. Returns a distance score (<= 1 is a hit). */
function hitScore(fish, species, hook, scene, assist) {
  const c = fishCollider(species, { pxPerUnit: scene.pxPerUnit });
  const r = scene.bite.hookRadius * (assist ? scene.bite.assistMult : 1);
  const nx = (hook.x - fish.x) / (c.halfW + r);
  const ny = (hook.y - fish.y) / (c.halfH + r);
  return nx * nx + ny * ny;
}

/**
 * Depth (y) of a hooked fish during a fight. `startY` is where it was hooked,
 * `startProgress` the fight's starting progress. Progress above the start pulls the fish
 * up toward the surface (1 = at the surface); progress below it lets the fish dive deeper,
 * but never below the floor. Continuous at startProgress, so there is no jump at the bite.
 */
export function fightDepthY(scene, startY, progress, startProgress) {
  const top = Math.min(startY, scene.surfaceY + scene.fight.topOffset);
  if (progress >= startProgress) {
    const t = (progress - startProgress) / (1 - startProgress);
    return startY + (top - startY) * t;
  }
  const deepest = Math.max(startY, scene.floorY - scene.fight.floorClearance);
  return startY + (deepest - startY) * ((startProgress - progress) / startProgress);
}

/** Horizontal position of a hooked fish during a fight: it is gradually drawn toward the angler. */
export function fightX(scene, startX, progress, startProgress) {
  const t = Math.max(0, (progress - startProgress) / (1 - startProgress));
  return startX + (scene.hook.rodTip.x - startX) * t * scene.fight.pullToAnglerFraction;
}

/**
 * Advance the world by dt seconds.
 * @param {object} world
 * @param {{pointer: {x:number,y:number}|null, click: boolean, fight?: {progress:number, startProgress:number}|null}} input
 *   `fight` is the current fight progress, which moves the hooked fish and hook.
 * @param {number} dt
 * @param {() => number} rng
 */
export function stepWorld(world, input, dt, rng) {
  const { scene } = world;
  const time = world.time + dt;
  let hook = stepHook(world.hook, input, dt, scene.hook, hookBounds(scene));

  const ctx = { time, scene, hook, magnetActive: hook.phase === 'sinking', assist: world.assist };
  let fish = world.fish.map((f) => stepSwimmer(f, world.speciesById[f.speciesId], ctx, dt, rng));

  // Fish that have crossed the pond are gone; new ones arrive at random from either side.
  fish = fish.filter((f) => f.state !== 'swimming' || !isOffscreen(f, scene, world.speciesById[f.speciesId]));
  let { nextUid, nextSpawn } = world;
  if (time >= nextSpawn) {
    const counts = new Map();
    for (const f of fish) counts.set(f.speciesId, (counts.get(f.speciesId) ?? 0) + 1);
    const species = pickOne(world.roster, scene, counts, rng);
    if (species && fish.length < scene.fishCount * 2) fish = [...fish, createSwimmer(species, nextUid++, scene, rng, true)];
    nextSpawn = time + nextSpawnDelay({ ...world, fish }, rng);
  }

  // Automatic bite: the first fish the hook touches is hooked immediately.
  if (hook.phase === 'sinking') {
    let best = -1;
    let bestScore = 1;
    fish.forEach((f, i) => {
      if (f.state !== 'swimming' || time < f.ignoreUntil) return;
      const score = hitScore(f, world.speciesById[f.speciesId], hook, scene, world.assist);
      if (score <= bestScore) {
        best = i;
        bestScore = score;
      }
    });
    if (best >= 0) {
      fish = fish.map((f, i) => (i === best ? { ...f, state: 'hooked' } : f));
      hook = { ...hook, phase: 'hooked', fishUid: fish[best].uid, startX: hook.x, startY: hook.y };
    }
  }

  // During a fight, the fight's progress sets how high the fish and hook are.
  if (hook.phase === 'hooked' && input.fight) {
    const { progress, startProgress } = input.fight;
    hook = {
      ...hook,
      x: fightX(scene, hook.startX, progress, startProgress),
      y: fightDepthY(scene, hook.startY, progress, startProgress),
    };
  }

  // A hooked fish is pinned to the hook by its mouth (eased, so it does not pop).
  fish = fish.map((f) => {
    if (f.state !== 'hooked') return f;
    const c = fishCollider(world.speciesById[f.speciesId], { pxPerUnit: scene.pxPerUnit });
    const k = 1 - Math.exp(-12 * dt);
    const tx = hook.x - f.dir * c.halfW;
    const ty = hook.y + Math.sin(time * 18) * 2;
    return { ...f, x: f.x + (tx - f.x) * k, y: f.y + (ty - f.y) * k, baseY: hook.y };
  });

  return { ...world, time, hook, fish, nextUid, nextSpawn };
}

export function hookedFish(world) {
  return world.fish.find((f) => f.state === 'hooked') ?? null;
}

/** The fish gets away (or the player lets it go): it swims off and ignores the hook for a while. The hook returns home. */
export function releaseFish(world) {
  const hooked = hookedFish(world);
  if (!hooked) return world;
  const { swim } = world.scene;
  return {
    ...world,
    hook: { ...world.hook, phase: 'rising', fishUid: null },
    fish: world.fish.map((f) =>
      f.uid === hooked.uid
        ? { ...f, state: 'swimming', ignoreUntil: world.time + swim.releaseIgnoreSeconds, fleeUntil: world.time + swim.fleeSeconds }
        : f,
    ),
  };
}

/** The fish is caught: it leaves the pond and is recorded (new fish keep arriving on their own). */
export function catchFish(world) {
  const hooked = hookedFish(world);
  if (!hooked) return world;
  return {
    ...world,
    hook: { ...world.hook, phase: 'rising', fishUid: null },
    fish: world.fish.filter((f) => f.uid !== hooked.uid),
    caught: [...world.caught, hooked.speciesId],
  };
}

/**
 * The pond got deeper or shallower (the window changed shape): move every free fish to the same relative depth.
 * `oldFloorY` is where the floor was before `world.scene.floorY` changed.
 */
export function refitDepth(world, oldFloorY) {
  const { scene } = world;
  if (oldFloorY === scene.floorY) return world;
  const top = scene.surfaceY + scene.waterMarginTop;
  const ratio = (scene.floorY - scene.waterMarginBottom - top) / (oldFloorY - scene.waterMarginBottom - top);
  const move = (y) => top + (y - top) * ratio;
  return { ...world, fish: world.fish.map((f) => (f.state === 'swimming' ? { ...f, baseY: move(f.baseY), y: move(f.y) } : f)) };
}
