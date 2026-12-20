import { test } from 'node:test';
import assert from 'node:assert/strict';
import roster from '../src/fish.json' with { type: 'json' };
import { hexToRgb, relativeLuminance, contrastRatio, simulateCvd, CVD_TYPES } from '../src/color.js';

// --- the helpers themselves ---

test('contrast ratio matches known WCAG values', () => {
  assert.equal(contrastRatio('#000000', '#ffffff').toFixed(2), '21.00');
  assert.equal(contrastRatio('#ffffff', '#ffffff').toFixed(2), '1.00');
  assert.equal(contrastRatio('#767676', '#ffffff').toFixed(2), '4.54'); // the classic "just passes AA" gray
  assert.equal(contrastRatio('#123456', '#abcdef'), contrastRatio('#abcdef', '#123456'), 'symmetric');
});

test('luminance is 0 for black and 1 for white', () => {
  assert.equal(relativeLuminance('#000000'), 0);
  assert.ok(Math.abs(relativeLuminance('#ffffff') - 1) < 1e-9);
});

test('hexToRgb parses and rejects bad input', () => {
  assert.deepEqual(hexToRgb('#ff8000'), [255, 128, 0]);
  assert.throws(() => hexToRgb('red'));
  assert.throws(() => hexToRgb('#fff'));
});

test('color-blindness simulation leaves grays alone and shifts reds and greens together', () => {
  for (const type of CVD_TYPES) {
    const [r, g, b] = simulateCvd('#808080', type);
    assert.ok(Math.abs(r - g) <= 3 && Math.abs(g - b) <= 3, `${type}: gray stays gray`);
  }
  // A pure red and a pure green look much closer to each other to a red-green color-blind viewer.
  const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const normal = dist(hexToRgb('#ff0000'), hexToRgb('#00ff00'));
  const deut = dist(simulateCvd('#ff0000', 'deuteranopia'), simulateCvd('#00ff00', 'deuteranopia'));
  assert.ok(deut < normal * 0.6, `deuteranopia ${deut.toFixed(0)} vs normal ${normal.toFixed(0)}`);
  assert.throws(() => simulateCvd('#ffffff', 'nope'));
});

// --- the fish ---

test('fish patterns stay visible against the body color, for every kind of color vision', () => {
  const MIN = 1.4; // luminance contrast between a pattern and the body it sits on
  for (const fish of roster) {
    if (fish.look.pattern === 'none') continue;
    const { body, accent } = fish.look.colors;
    assert.ok(contrastRatio(body, accent) >= MIN, `${fish.id}: normal vision ${contrastRatio(body, accent).toFixed(2)}`);
    for (const type of CVD_TYPES) {
      const ratio = contrastRatio(simulateCvd(body, type), simulateCvd(accent, type));
      assert.ok(ratio >= MIN, `${fish.id}: ${type} ${ratio.toFixed(2)}`);
    }
  }
});

test('every fish has a belly clearly different from its back, so the body shape reads', () => {
  for (const fish of roster) {
    const { body, belly } = fish.look.colors;
    if (fish.look.colors.body.toLowerCase() === belly.toLowerCase()) assert.fail(`${fish.id}: belly equals body`);
  }
});

// --- the interface text (colors copied from index.html; keep in sync) ---

const TEXT_PAIRS = [
  // [description, foreground, background, minimum ratio]
  ['page text on page', '#eaf4f8', '#0b1f2a', 4.5],
  ['page text on status bar', '#eaf4f8', '#12303f', 4.5],
  ['card text on card', '#eaf4f8', '#12303f', 4.5],
  ['question text on panel', '#eaf4f8', '#0b1f2a', 4.5],
  ['answer button text', '#12303f', '#f4fbff', 4.5],
  ['answer button text on hover', '#12303f', '#fff6cc', 4.5],
  ['answer button text on hint', '#12303f', '#fff3b0', 4.5],
  ['hint star on hint', '#8a5200', '#fff3b0', 3],
  ['small hint and note text', '#cfe3ec', '#0b1f2a', 4.5],
  ['note text on card', '#9ab8c6', '#12303f', 4.5],
  ['small text in fish cards', '#b9d6e2', '#1b4458', 4.5],
  ['unknown fish card text', '#a9c2cf', '#173646', 4.5],
  ['primary button text', '#ffffff', '#1f6f96', 4.5],
  ['secondary button text', '#cfe3ec', '#12303f', 4.5],
  ['danger button text', '#ffffff', '#7a3b2e', 4.5],
  ['NEW badge', '#12303f', '#f0e442', 4.5],
  ['count badge', '#12303f', '#e69f00', 4.5],
  ['banner title', '#eaf4f8', '#0b1f2a', 4.5],
  ['banner subtitle', '#f0e442', '#0b1f2a', 4.5],
];

test('interface text meets WCAG AA contrast', () => {
  for (const [what, fg, bg, min] of TEXT_PAIRS) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= min, `${what}: ${fg} on ${bg} is ${ratio.toFixed(2)}, needs ${min}`);
  }
});

test('the interface colors listed here still appear in index.html', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = (await readFile(new URL('../index.html', import.meta.url), 'utf8')).toLowerCase();
  for (const [what, fg, bg] of TEXT_PAIRS) {
    assert.ok(html.includes(fg.toLowerCase()), `${what}: ${fg} not found in index.html (update the table)`);
    assert.ok(html.includes(bg.toLowerCase()), `${what}: ${bg} not found in index.html (update the table)`);
  }
});
