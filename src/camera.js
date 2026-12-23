// Camera for the fight: zoom and pan toward the fish and line. Pure, no DOM.
// A view is a rectangle in scene coordinates: { x, y, w, h }, applied as the SVG viewBox.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Narrowest and widest windows (width / height) the view stretches to; beyond that the picture is letterboxed. */
export const MIN_ASPECT = 0.75;
export const MAX_ASPECT = 3;

/**
 * Everything visible when nothing is zoomed. The play area (scene.width x scene.height) always
 * fits entirely; a wider window shows more sky and water at the sides, a taller one more sky above.
 * @param {object} scene
 * @param {number} [aspect]  window width / height. Defaults to the scene's own shape.
 */
export function fullView(scene, aspect = scene.width / scene.height) {
  const a = Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, aspect));
  const own = scene.width / scene.height;
  if (a >= own) {
    const w = scene.height * a;
    return { x: (scene.width - w) / 2, y: 0, w, h: scene.height };
  }
  const h = scene.width / a;
  return { x: 0, y: scene.height - h, w: scene.width, h };
}

/**
 * The horizontal range fish and the hook may use. It starts as the play area and is widened by the
 * game to the whole visible window (scene.playX = { min, max }), so wide windows are not left empty.
 */
export function playRange(scene) {
  return scene.playX ?? { min: 0, max: scene.width };
}

/**
 * A view zoomed in on `focus`, never leaving the full view and keeping its aspect ratio.
 * `lift` shifts the view so the focus sits a little below the center, leaving
 * room above it (the question panel covers the top of the screen).
 * @param {object} scene
 * @param {{x:number,y:number}} focus
 * @param {number} zoom  1 = the full view, 2 = half the width and height.
 * @param {number} [lift]  Fraction of the view height.
 * @param {number} [aspect]  window width / height.
 */
export function cameraTarget(scene, focus, zoom, lift = 0, aspect) {
  const full = fullView(scene, aspect);
  const z = Math.max(1, zoom);
  const w = full.w / z;
  const h = full.h / z;
  const cx = clamp(focus.x, full.x + w / 2, full.x + full.w - w / 2);
  const cy = clamp(focus.y - lift * h, full.y + h / 2, full.y + full.h - h / 2);
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/** Move a view toward a target with exponential easing (frame-rate independent). */
export function easeCamera(view, target, dt, rate = 3) {
  const k = 1 - Math.exp(-rate * dt);
  return {
    x: view.x + (target.x - view.x) * k,
    y: view.y + (target.y - view.y) * k,
    w: view.w + (target.w - view.w) * k,
    h: view.h + (target.h - view.h) * k,
  };
}

/** SVG viewBox attribute text. */
export function viewBoxAttr(view) {
  return `${view.x.toFixed(2)} ${view.y.toFixed(2)} ${view.w.toFixed(2)} ${view.h.toFixed(2)}`;
}
