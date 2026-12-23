// Touch gestures. Pure helpers so the rules can be tested; src/game.js wires them to pointer events.
//
// Touch play: put a finger on the water to cast; keep it down and drag to steer. The hook is held above the
// fingertip so the finger never hides it. A quick tap with no movement while the hook is sinking pulls it back.

/** How far above the fingertip the hook is held, in screen pixels. */
export const FINGER_LIFT_PX = 70;
/** A press counts as a tap if it moves less than this many pixels... */
export const TAP_MAX_MOVE_PX = 14;
/** ...and is released within this many milliseconds. */
export const TAP_MAX_MS = 320;

/**
 * Start tracking a finger.
 * @param {number} x  screen px
 * @param {number} y  screen px
 * @param {number} now  ms
 * @param {boolean} cast  true when this press is the one that cast the line (so releasing it must not pull back)
 */
export function startGesture(x, y, now, cast) {
  return { x0: x, y0: y, t0: now, moved: 0, cast };
}

/** Record movement; returns a new gesture. */
export function moveGesture(g, x, y) {
  return { ...g, moved: Math.max(g.moved, Math.hypot(x - g.x0, y - g.y0)) };
}

/** Was this press a tap (short, and the finger stayed put)? */
export function isTap(g, now) {
  return g.moved < TAP_MAX_MOVE_PX && now - g.t0 <= TAP_MAX_MS;
}

/** Should releasing the finger pull the hook back up? Only a quick tap on a sinking hook, and not the tap that cast it. */
export function releasePullsBack(g, now, hookPhase) {
  return hookPhase === 'sinking' && !g.cast && isTap(g, now);
}
