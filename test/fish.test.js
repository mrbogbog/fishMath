import { test } from 'node:test';
import assert from 'node:assert/strict';
import roster from '../src/fish.json' with { type: 'json' };
import tuning from '../src/tuning.json' with { type: 'json' };
import { validateFish } from '../src/fish-schema.js';
import { fishSvg, fishSize, resolveLook } from '../src/fish-render.js';

const bySize = (cls) => roster.filter((f) => f.sizeClass === cls);

test('every roster fish passes schema validation', () => {
  for (const fish of roster) assert.deepEqual(validateFish(fish, tuning), [], fish.id);
});

test('validation catches bad configs', () => {
  const good = roster[0];
  assert.ok(validateFish({ ...good, rarity: 'legendary' }, tuning).length);
  assert.ok(validateFish({ ...good, sizeClass: 'huge' }, tuning).length);
  assert.ok(validateFish({ ...good, depthRange: [0.6, 0.2] }, tuning).length);
  assert.ok(validateFish({ ...good, fight: { bogus: 1 } }, tuning).length);
  assert.ok(validateFish({ ...good, look: { ...good.look, tail: 'square' } }, tuning).length);
  assert.ok(validateFish({ ...good, look: { ...good.look, colors: { ...good.look.colors, body: 'blue' } } }, tuning).length);
});

test('roster composition matches the v1 spec', () => {
  assert.ok(roster.length >= 6 && roster.length <= 8, `${roster.length} species`);
  for (const cls of Object.keys(tuning.sizeClasses)) {
    const count = bySize(cls).length;
    assert.ok(count >= 2 && count <= 3, `${cls} has ${count} species`);
  }
  assert.ok(roster.some((f) => f.rarity === 'rare'), 'at least one rare species');
  assert.equal(new Set(roster.map((f) => f.id)).size, roster.length, 'ids unique');
  assert.equal(new Set(roster.map((f) => f.name)).size, roster.length, 'names unique');
});

test('visual size grows with size class, so size signals difficulty', () => {
  const max = (cls) => Math.max(...bySize(cls).map((f) => f.size));
  const min = (cls) => Math.min(...bySize(cls).map((f) => f.size));
  assert.ok(max('small') < min('medium'), 'every small fish is smaller than every medium fish');
  assert.ok(max('medium') < min('large'), 'every medium fish is smaller than every large fish');
});

test('rarer fish live deeper or swim faster than the average common fish', () => {
  const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const common = roster.filter((f) => f.rarity === 'common');
  const rare = roster.filter((f) => f.rarity === 'rare');
  const depth = (f) => (f.depthRange[0] + f.depthRange[1]) / 2;
  assert.ok(avg(rare.map(depth)) > avg(common.map(depth)) || avg(rare.map((f) => f.swim.speed)) > avg(common.map((f) => f.swim.speed)));
});

test('species are distinguishable by shape or pattern, not by color alone', () => {
  const key = (f) => {
    const l = resolveLook(f);
    return [l.tail, l.dorsal, l.pattern, l.whiskers, l.gillSpot].join('|');
  };
  const seen = new Map();
  for (const f of roster) {
    assert.ok(!seen.has(key(f)), `${f.id} has the same shape/pattern features as ${seen.get(key(f))}`);
    seen.set(key(f), f.id);
  }
});

// A tiny well-formedness check: tags balance and nothing is NaN.
function assertWellFormed(svg, label) {
  assert.ok(svg.startsWith('<svg '), `${label}: starts with <svg`);
  assert.ok(svg.endsWith('</svg>'), `${label}: ends with </svg>`);
  assert.ok(!/NaN|undefined|Infinity/.test(svg), `${label}: no NaN/undefined/Infinity`);
  const stack = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    const [, closing, tag, , selfClosing] = m;
    if (selfClosing) continue;
    if (closing) assert.equal(stack.pop(), tag, `${label}: unbalanced </${tag}>`);
    else stack.push(tag);
  }
  assert.deepEqual(stack, [], `${label}: unclosed tags`);
}

test('every fish renders to well-formed SVG at several times, flipped and not', () => {
  for (const fish of roster) {
    for (const time of [0, 0.37, 1.5, 12.2]) {
      for (const flip of [false, true]) assertWellFormed(fishSvg(fish, { time, flip }), `${fish.id} t=${time} flip=${flip}`);
    }
  }
});

test('rendering is deterministic, and time changes the animation', () => {
  const fish = roster.find((f) => f.id === 'trout');
  assert.equal(fishSvg(fish, { time: 1 }), fishSvg(fish, { time: 1 }));
  assert.notEqual(fishSvg(fish, { time: 0 }), fishSvg(fish, { time: 0.2 }));
  assert.notEqual(fishSvg(fish), fishSvg(fish, { flip: true }));
});

test('every fish draws a different picture', () => {
  const pictures = new Set(roster.map((f) => fishSvg(f)));
  assert.equal(pictures.size, roster.length);
});

test('fish size in pixels scales with config size', () => {
  const small = fishSize({ ...roster[0], size: 1 });
  const big = fishSize({ ...roster[0], size: 2 });
  assert.ok(Math.abs(big.width / small.width - 2) < 1e-9);
  assert.ok(Math.abs(big.height / small.height - 2) < 1e-9);
});

test('missing look fields fall back to defaults', () => {
  const bare = { id: 'bare', name: 'Bare', size: 1, look: {} };
  assertWellFormed(fishSvg(bare), 'bare');
});

test('names are escaped in the accessible label', () => {
  const svg = fishSvg({ ...roster[0], name: 'A "quoted" <fish>' });
  assert.ok(svg.includes('aria-label="A &quot;quoted&quot; &lt;fish&gt;"'));
});
