// The game world: a pond of fish, the hook, and the rules connecting them.
// See overview.md sections 3 and 4. No DOM. The only impurity is the injected rng.
//
// World state is never mutated; every function returns a new world.

import { fishCollider } from './fish-render.js';
import { createHook, stepHook, hookBounds } from './hook.js';
import { createSwimmer, stepSwimmer } from './swim.js';

/**
 * Pick the starting fish: weighted by rarity, with a per-species cap by rarity.
 * Fish do not respawn, so this is the whole round.
 */
function pickSpecies(roster, scene, rng) {
  const counts = new Map();
  const picks = [];
  while (picks.length < scene.fishCount) {
    const open = roster.filter((s) => (counts.get(s.id) ?? 0) < scene.maxPerSpecies[s.rarity]);
    if (!open.length) break;
    const total = open.reduce((sum, s) => sum + scene.rarityWeights[s.rarity], 0);
    let roll = rng() * total;
    const species = open.find((s) => (roll -= scene.rarityWeights[s.rarity]) < 0) ?? open[open.length - 1];
    counts.set(species.id, (counts.get(species.id) ?? 0) + 1);
    picks.push(species);
  }
  return picks;
}

/**
 * @param {{roster: object[], scene: object, rng: () => number, assist?: boolean}} options
 */
export function createWorld({ roster, scene, rng, assist = false }) {
  return {
    scene,
    speciesById: Object.fromEntries(roster.map((s) => [s.id, s])),
    time: 0,
    assist,
    hook: createHook(scene.hook),
    fish: pickSpecies(roster, scene, rng).map((s, i) => createSwimmer(s, i + 1, scene, rng)),
    caught: [], // species ids, in order
  };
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

  return { ...world, time, hook, fish };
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

/** The fish is caught: it leaves the pond for good (no respawn) and is recorded. */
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

/** The round ends when no fish are left in the pond. */
export function isRoundOver(world) {
  return world.fish.length === 0;
}
