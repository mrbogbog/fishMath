import { test } from 'node:test';
import assert from 'node:assert/strict';
import scene from '../src/scene.json' with { type: 'json' };
import { sceneBackgroundSvg, anglerSvg } from '../src/scene-art.js';

function assertWellFormed(markup, label) {
  assert.ok(!/NaN|undefined|Infinity/.test(markup), `${label}: no NaN/undefined/Infinity`);
  const stack = [];
  for (const m of markup.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    const [, closing, tag, , selfClosing] = m;
    if (selfClosing) continue;
    if (closing) assert.equal(stack.pop(), tag, `${label}: unbalanced </${tag}>`);
    else stack.push(tag);
  }
  assert.deepEqual(stack, [], `${label}: unclosed tags`);
}

test('background and angler are well-formed and deterministic', () => {
  assertWellFormed(sceneBackgroundSvg(scene), 'background');
  assertWellFormed(anglerSvg(scene), 'angler');
  assert.equal(sceneBackgroundSvg(scene), sceneBackgroundSvg(scene));
});

test('the rod ends at the configured rod tip', () => {
  const svg = anglerSvg(scene);
  assert.ok(svg.includes(`x2="${scene.hook.rodTip.x}" y2="${scene.hook.rodTip.y}"`));
});

test('the hook home hangs below the rod tip and above the water', () => {
  const { rodTip, home } = scene.hook;
  assert.ok(home.y > rodTip.y && home.y < scene.surfaceY);
});
