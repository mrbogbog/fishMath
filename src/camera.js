// Camera for the fight: zoom and pan toward the fish and line. Pure, no DOM.
// A view is a rectangle in scene coordinates: { x, y, w, h }, applied as the SVG viewBox.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** The whole scene. */
export function fullView(scene) {
  return { x: 0, y: 0, w: scene.width, h: scene.height };
}

/**
 * A view zoomed in on `focus`, never leaving the scene and keeping the scene's aspect ratio.
 * `lift` shifts the view so the focus sits a little below the center, leaving
 * room above it (the question panel covers the top of the screen).
 * @param {object} scene
 * @param {{x:number,y:number}} focus
 * @param {number} zoom  1 = whole scene, 2 = half the width and height.
 * @param {number} [lift]  Fraction of the view height.
 */
export function cameraTarget(scene, focus, zoom, lift = 0) {
  const z = Math.max(1, zoom);
  const w = scene.width / z;
  const h = scene.height / z;
  const cx = clamp(focus.x, w / 2, scene.width - w / 2);
  const cy = clamp(focus.y - lift * h, h / 2, scene.height - h / 2);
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
