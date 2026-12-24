// Fish swimming. See overview.md section 4. Pure apart from the injected rng.
//
// Patterns (from fish.json swim.pattern):
//   drift  lazy constant swimming with a tiny wobble
//   sine   steady swimming on a wavy path
//   dart   slow cruising punctuated by short bursts (rare species)

import { fishCollider } from './fish-render.js';
import { playRange } from './camera.js';

const TWO_PI = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Vertical wobble amplitude (px) and frequency (rad/s) per pattern. */
const WOBBLE = { drift: { amp: 5, freq: 0.9 }, sine: { amp: 16, freq: 1.4 }, dart: { amp: 6, freq: 2 } };

export function waterTop(scene) {
  return scene.surfaceY + scene.waterMarginTop;
}
export function waterBottom(scene) {
  return scene.floorY - scene.waterMarginBottom;
}
export function depthToY(scene, depth) {
  return waterTop(scene) + depth * (waterBottom(scene) - waterTop(scene));
}

/** Horizontal limits for a fish's center, leaving room for its tail. */
export function swimBounds(scene, species) {
  const room = fishCollider(species, { pxPerUnit: scene.pxPerUnit }).halfW * 1.45;
  const r = playRange(scene);
  const minX = r.min + scene.swim.edgeMargin + room;
  const maxX = r.max - scene.swim.edgeMargin - room;
  if (minX > maxX) return { minX: (r.min + r.max) / 2, maxX: (r.min + r.max) / 2 }; // a fish wider than the pond
  return { minX, maxX };
}

/** How far past the play range's edge a fish's center must be before it is completely out of sight. */
export function exitMargin(scene, species) {
  return fishCollider(species, { pxPerUnit: scene.pxPerUnit }).halfW * 1.45 + 10;
}

/** Has this fish swum completely off the far side of the pond? (Fish are never gone from the side they entered.) */
export function isOffscreen(fish, scene, species) {
  const r = playRange(scene);
  const m = exitMargin(scene, species);
  return (fish.dir > 0 && fish.x > r.max + m) || (fish.dir < 0 && fish.x < r.min - m);
}

/**
 * Create one swimming fish of the given species at a random depth in its range.
 * `entering` starts it just off one side of the pond, heading in; otherwise it starts at a random spot.
 */
export function createSwimmer(species, uid, scene, rng, entering = false) {
  const [lo, hi] = species.depthRange;
  const { minX, maxX } = swimBounds(scene, species);
  const y = depthToY(scene, lo + rng() * (hi - lo));
  const dir = rng() < 0.5 ? -1 : 1; // +1 faces right
  const r = playRange(scene);
  const x = entering ? (dir > 0 ? r.min - exitMargin(scene, species) : r.max + exitMargin(scene, species)) : minX + rng() * (maxX - minX);
  return {
    uid,
    speciesId: species.id,
    state: 'swimming', // 'swimming' | 'hooked'
    x,
    y,
    baseY: y,
    dir,
    phase: rng() * TWO_PI,
    mode: 'cruise', // dart only: 'cruise' | 'burst'
    modeTimer: 0.5 + rng() * 2,
    ignoreUntil: 0, // will not bite or be attracted before this time
    fleeUntil: 0, // bursts away until this time (after being released)
  };
}

/**
 * Advance one fish. Hooked fish are not moved here (the world pins them to the hook).
 * @param {object} fish
 * @param {object} species  Entry from fish.json.
 * @param {{time:number, scene:object, hook:object, magnetActive:boolean, assist:boolean}} ctx
 * @param {number} dt
 * @param {() => number} rng
 */
export function stepSwimmer(fish, species, ctx, dt, rng) {
  if (fish.state !== 'swimming') return fish;
  const { scene, time } = ctx;
  const pattern = species.swim.pattern;
  const f = { ...fish };

  // Speed for this pattern and mode.
  let speedMul = pattern === 'drift' ? 0.8 : 1;
  if (pattern === 'dart') {
    f.modeTimer -= dt;
    if (f.modeTimer <= 0) {
      if (f.mode === 'cruise') {
        f.mode = 'burst';
        f.modeTimer = 0.45;
        if (rng() < 0.3) f.dir = -f.dir;
      } else {
        f.mode = 'cruise';
        f.modeTimer = 1.2 + rng() * 1.8;
      }
    }
    speedMul = f.mode === 'burst' ? 3 : 0.35;
  }
  if (time < f.fleeUntil) speedMul = Math.max(speedMul, 3);
  f.x += f.dir * species.swim.speed * speedMul * dt;

  // Magnetism: nearby fish drift toward a sinking hook, and turn to face it.
  if (ctx.magnetActive && time >= f.ignoreUntil) {
    const m = scene.magnet;
    const radius = m.radius * (ctx.assist ? m.assistRadiusMult : 1);
    const dx = ctx.hook.x - f.x;
    const dy = ctx.hook.y - f.y;
    const dist = Math.hypot(dx, dy);
    if (dist < radius && dist > 1) {
      const pull = (1 - dist / radius) * m.speed * (ctx.assist ? m.assistSpeedMult : 1);
      f.x += (dx / dist) * pull * dt;
      f.baseY += (dy / dist) * pull * dt;
      if (Math.abs(dx) > 25) f.dir = dx > 0 ? 1 : -1;
    }
  }

  // Vertical position: base depth plus a gentle wobble, kept inside the water.
  const w = WOBBLE[pattern];
  f.baseY = clamp(f.baseY, waterTop(scene) + w.amp, waterBottom(scene) - w.amp);
  f.y = f.baseY + w.amp * Math.sin(time * w.freq + f.phase);
  return f;
}
