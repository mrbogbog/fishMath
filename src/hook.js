// Hook state machine. See overview.md section 4. Pure: no DOM, no clocks.
//
// Phases:
//   idle     hanging at home, waiting for a click to cast
//   sinking  in the water; eases toward the pointer (or sinks straight down with no pointer)
//   rising   returning home, at no cost: after touching the bottom or a side, or after cfg.castSeconds with no bite
//   hooked   a fish is on the line (the world owns what happens next)

import { playRange } from './camera.js';

/** How close (scene units) to a side counts as touching it. */
const SIDE_EPS = 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** @param {{home: {x:number,y:number}}} cfg */
export function createHook(cfg) {
  return { phase: 'idle', x: cfg.home.x, y: cfg.home.y, fishUid: null, castTime: 0 };
}

/** World-space limits the hook may move within. */
export function hookBounds(scene) {
  return {
    minX: playRange(scene).min + scene.hook.edgeMargin,
    maxX: playRange(scene).max - scene.hook.edgeMargin,
    surfaceY: scene.surfaceY,
    floorY: scene.floorY,
  };
}

/**
 * @param {object} hook
 * @param {{pointer: {x:number,y:number}|null, click: boolean}} input
 * @param {number} dt seconds
 * @param {object} cfg  The `hook` section of scene.json.
 * @param {{minX:number,maxX:number,surfaceY:number,floorY:number}} bounds
 */
export function stepHook(hook, input, dt, cfg, bounds) {
  switch (hook.phase) {
    case 'idle':
      return input.click ? { ...hook, phase: 'sinking', castTime: 0 } : hook;

    case 'sinking': {
      const p = input.pointer;
      const targetX = p ? clamp(p.x, bounds.minX, bounds.maxX) : hook.x;
      const targetY = p ? clamp(p.y, bounds.surfaceY, bounds.floorY) : bounds.floorY;
      // Ease toward the target, then cap the speed so the hook feels weighty and sinks slowly.
      const k = 1 - Math.exp(-cfg.easeRate * dt);
      const dx = clamp((targetX - hook.x) * k, -cfg.maxSpeedX * dt, cfg.maxSpeedX * dt);
      const dy = clamp((targetY - hook.y) * k, -cfg.maxRiseSpeed * dt, cfg.maxSinkSpeed * dt);
      const next = { ...hook, x: hook.x + dx, y: hook.y + dy, castTime: (hook.castTime ?? 0) + dt };
      // The cast is cancelled (the hook floats home, no harm done) when it times out or runs into a side.
      if (next.castTime >= (cfg.castSeconds ?? Infinity)) return { ...next, phase: 'rising' };
      if (p && (next.x <= bounds.minX + SIDE_EPS || next.x >= bounds.maxX - SIDE_EPS)) return { ...next, phase: 'rising' };
      if (next.y >= bounds.floorY - cfg.floorMargin) return { ...next, y: bounds.floorY - cfg.floorMargin, phase: 'rising' };
      return next;
    }

    case 'rising': {
      const dx = cfg.home.x - hook.x;
      const dy = cfg.home.y - hook.y;
      const dist = Math.hypot(dx, dy);
      const step = cfg.homeSpeed * dt;
      if (dist <= step) return { ...hook, x: cfg.home.x, y: cfg.home.y, phase: 'idle', fishUid: null };
      return { ...hook, x: hook.x + (dx / dist) * step, y: hook.y + (dy / dist) * step };
    }

    default: // 'hooked': the fight owns the hook
      return hook;
  }
}
