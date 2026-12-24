// Camera for the fight: zoom and pan toward the fish and line. Pure, no DOM.
// A view is a rectangle in scene coordinates: { x, y, w, h }, applied as the SVG viewBox.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Narrowest and widest windows (width / height) the view stretches to; beyond that the picture is letterboxed. */
export const MIN_ASPECT = 0.4; // a tall phone
export const MAX_ASPECT = 3;
/**
 * In a tall window the view never shows more than this much height, so phones get a bigger, closer picture.
 * Height beyond the scene's own is extra water below the pond (the floor moves down, see `waterDepthExtra`), not sky.
 */
export const MAX_VIEW_HEIGHT = 800;
/** How far below the seabed the fight camera may look (so a hooked fish can sit in the strip above the pop-up on a phone). */
export const FIGHT_BOTTOM_PAD = 450;

/** Width and height of the unzoomed view for a window shape. */
export function viewSize(scene, aspect = scene.width / scene.height) {
  const a = clamp(aspect, MIN_ASPECT, MAX_ASPECT);
  const h = a >= scene.width / scene.height ? scene.height : Math.min(MAX_VIEW_HEIGHT, scene.width / a);
  return { w: h * a, h };
}

/**
 * How much deeper than the base scene the water should be for a window shape: 0 in a landscape window,
 * more the taller the window is. Rounded to 10 so the scene art is not rebuilt on every pixel of a resize.
 */
export function waterDepthExtra(scene, aspect = scene.width / scene.height) {
  return Math.max(0, Math.round((viewSize(scene, aspect).h - scene.height) / 10) * 10);
}

/** The lowest scene coordinate there is (the base scene height, plus any extra water depth). */
export function worldBottom(scene) {
  return scene.height + (scene.floorY - (scene.baseFloorY ?? scene.floorY));
}

/**
 * Everything visible when nothing is zoomed. A wide window shows more sky and water at the sides, a tall one
 * more water below; a tall and narrow one (a phone) shows only a slice of the width, centered on `focusX`
 * (so the camera can follow the hook sideways). The play area's full height is always visible.
 * @param {object} scene
 * @param {number} [aspect]  window width / height. Defaults to the scene's own shape.
 * @param {number} [focusX]  Where to center a view narrower than the scene.
 */
export function fullView(scene, aspect = scene.width / scene.height, focusX = scene.width / 2) {
  const { w, h } = viewSize(scene, aspect);
  const x = w >= scene.width ? (scene.width - w) / 2 : clamp(focusX - w / 2, 0, scene.width - w);
  return { x, y: 0, w, h };
}

/**
 * The horizontal range fish and the hook may use. A wide window gets the whole visible width; a narrow one
 * (a phone) gets a stretch of the pond a bit wider than the screen, so there are always fish nearby.
 * @returns {{min: number, max: number}}
 */
export function playBounds(scene, aspect = scene.width / scene.height) {
  const v = fullView(scene, aspect);
  if (v.w >= scene.width) return { min: v.x, max: v.x + v.w };
  const span = Math.min(scene.width, Math.max(v.w * 1.8, 560));
  return { min: (scene.width - span) / 2, max: (scene.width + span) / 2 };
}

/**
 * The horizontal range fish and the hook may use. It starts as the play area and is widened or narrowed by the
 * game to suit the window (scene.playX = { min, max }).
 */
export function playRange(scene) {
  return scene.playX ?? { min: 0, max: scene.width };
}

/**
 * A view zoomed in on `focus`, keeping the window's aspect ratio and staying inside the scene.
 * `lift` shifts the view so the focus sits below the center (negative: above it), leaving room for the pop-up.
 * @param {object} scene
 * @param {{x:number,y:number}} focus
 * @param {number} zoom  1 = the unzoomed view, 2 = half the width and height.
 * @param {number} [lift]  Fraction of the view height.
 * @param {number} [aspect]  window width / height.
 * @param {number} [bottomPad]  How far below the seabed the view may reach.
 */
export function cameraTarget(scene, focus, zoom, lift = 0, aspect, bottomPad = 0) {
  const base = fullView(scene, aspect);
  const z = Math.max(1, zoom);
  const w = base.w / z;
  const h = base.h / z;
  const wide = base.w >= scene.width;
  const minX = wide ? base.x : 0;
  const maxX = wide ? base.x + base.w : scene.width;
  const cx = clamp(focus.x, minX + w / 2, maxX - w / 2);
  const top = base.y + h / 2;
  const cy = clamp(focus.y - lift * h, top, Math.max(top, worldBottom(scene) + bottomPad - h / 2));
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
