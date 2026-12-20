// Color helpers for the accessibility audit: WCAG contrast and color-blindness simulation.
// Pure. Used by tests (and available to tools); the game itself does not need them at runtime.

/** @param {string} hex "#rrggbb" @returns {[number, number, number]} 0..255 */
export function hexToRgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Not a #rrggbb color: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toLinear = (c) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (v) => {
  const c = Math.min(1, Math.max(0, v));
  return Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255);
};

const asRgb = (c) => (typeof c === 'string' ? hexToRgb(c) : c);

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function relativeLuminance(color) {
  const [r, g, b] = asRgb(color).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1 (identical) to 21 (black on white). */
export function contrastRatio(a, b) {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Machado et al. (2009) matrices at full severity, applied to linear RGB. */
const CVD_MATRICES = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
export const CVD_TYPES = Object.keys(CVD_MATRICES);

/** How a color looks to someone with the given kind of color blindness. Returns [r, g, b]. */
export function simulateCvd(color, type) {
  const m = CVD_MATRICES[type];
  if (!m) throw new Error(`Unknown color-blindness type: ${type}`);
  const lin = asRgb(color).map(toLinear);
  return m.map((row) => fromLinear(row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]));
}
