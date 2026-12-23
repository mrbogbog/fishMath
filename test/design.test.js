import { test } from 'node:test';
import assert from 'node:assert/strict';
import roster from '../src/fish.json' with { type: 'json' };
import { contrastRatio } from '../src/color.js';
import { THEMES, themePairs } from '../design/themes.js';
import { STYLES, CHAR_VARIANTS, characterSvg, fishStyledSvg, mix, light, dark, capsule } from '../src/art.js';

function assertWellFormed(markup, label) {
  assert.ok(markup.startsWith('<svg ') && markup.endsWith('</svg>'), `${label}: svg wrapper`);
  assert.ok(!/NaN|undefined|Infinity/.test(markup), `${label}: no NaN/undefined/Infinity`);
  const stack = [];
  for (const m of markup.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    const [, closing, tag, , selfClosing] = m;
    if (selfClosing) continue;
    if (closing) assert.equal(stack.pop(), tag, `${label}: unbalanced </${tag}>`);
    else stack.push(tag);
  }
  assert.deepEqual(stack, [], `${label}: unclosed tags`);
  const ids = [...markup.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, `${label}: duplicate ids`);
  // Every url(#id) must point at something defined.
  for (const m of markup.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(m[1]), `${label}: missing #${m[1]}`);
}

// --- UI themes ---

test('there are four themes with unique ids and letters, and every color is valid', () => {
  assert.equal(THEMES.length, 4);
  assert.equal(new Set(THEMES.map((t) => t.id)).size, 4);
  assert.deepEqual(THEMES.map((t) => t.letter), ['A', 'B', 'C', 'D']);
  for (const t of THEMES) for (const [k, v] of Object.entries(t.colors)) assert.match(v, /^#[0-9a-f]{6}$/i, `${t.id}.${k}`);
});

test('every theme meets WCAG AA contrast for all of its text', () => {
  for (const t of THEMES) {
    for (const { label, fg, bg, min } of themePairs(t)) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= min, `${t.name}: ${label} ${fg} on ${bg} is ${ratio.toFixed(2)}, needs ${min}`);
    }
  }
});

// --- color helpers ---

test('mix, light and dark behave', () => {
  assert.equal(mix('#000000', '#ffffff', 0), '#000000');
  assert.equal(mix('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
  assert.ok(contrastRatio(light('#336699', 0.3), '#000000') > contrastRatio('#336699', '#000000'));
  assert.ok(contrastRatio(dark('#336699', 0.3), '#000000') < contrastRatio('#336699', '#000000'));
});

test('capsule paths are valid numbers', () => {
  assert.ok(!/NaN/.test(capsule(0, 0, 0, 0, 5)), 'zero-length capsule does not blow up');
  assert.match(capsule(10, 10, 50, 30, 4), /^M /);
});

// --- characters ---

test('every style renders every costume variant to well-formed SVG', () => {
  for (const s of STYLES) {
    CHAR_VARIANTS.forEach((v, i) => assertWellFormed(characterSvg(s.id, v), `${s.id} variant ${i}`));
  }
});

test('the costume variants cover all hair styles and hats, and valid colors', () => {
  assert.deepEqual(new Set(CHAR_VARIANTS.map((v) => v.hairStyle)), new Set(['short', 'curly', 'long']));
  assert.deepEqual(new Set(CHAR_VARIANTS.map((v) => v.hatStyle)), new Set(['bucket', 'cap', 'straw']));
  for (const v of CHAR_VARIANTS) for (const k of ['skin', 'hair', 'eyes', 'hat', 'coat', 'pants', 'boots', 'pole']) assert.match(v[k], /^#[0-9a-f]{6}$/i, k);
});

test('changing a customization option changes the picture, in every style', () => {
  for (const s of STYLES) {
    const base = characterSvg(s.id, CHAR_VARIANTS[0]);
    for (const change of [{ skin: '#8d5a3c' }, { hair: '#222222' }, { eyes: '#00aa00' }, { hairStyle: 'long' }, { hatStyle: 'cap' }, { coat: '#00aa66' }, { boots: '#ffffff' }]) {
      assert.notEqual(characterSvg(s.id, { ...CHAR_VARIANTS[0], ...change }), base, `${s.id} ${JSON.stringify(change)}`);
    }
  }
});

test('the four character styles look different from each other', () => {
  const pictures = STYLES.map((s) => characterSvg(s.id).replace(/ id="[^"]+"|url\(#[^)]+\)/g, ''));
  assert.equal(new Set(pictures).size, 4);
});

test('separate renders never share gradient ids, so many on one page cannot clash', () => {
  const a = characterSvg('painted');
  const b = characterSvg('painted');
  const idsA = [...a.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  const idsB = new Set([...b.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  assert.ok(idsA.length > 0);
  for (const id of idsA) assert.ok(!idsB.has(id), id);
});

// --- fish ---

test('every style renders every species to well-formed SVG, at several times', () => {
  for (const s of STYLES) {
    for (const fish of roster) {
      for (const time of [0, 0.4, 3]) assertWellFormed(fishStyledSvg(fish, s.id, { time }), `${s.id} ${fish.id} t=${time}`);
    }
  }
});

test('each species looks different from the others within every style', () => {
  for (const s of STYLES) {
    const pictures = roster.map((f) => fishStyledSvg(f, s.id).replace(/ id="[^"]+"|url\(#[^)]+\)|clip-path="[^"]+"/g, ''));
    assert.equal(new Set(pictures).size, roster.length, s.id);
  }
});

test('the same species looks different in each of the four styles', () => {
  for (const fish of roster) {
    const pictures = STYLES.map((s) => fishStyledSvg(fish, s.id).replace(/ id="[^"]+"|url\(#[^)]+\)|clip-path="[^"]+"/g, ''));
    assert.equal(new Set(pictures).size, 4, fish.id);
  }
});

test('styled fish animate with time and keep a positive viewBox', () => {
  for (const s of STYLES) {
    const fish = roster[0];
    assert.notEqual(fishStyledSvg(fish, s.id, { time: 0 }), fishStyledSvg(fish, s.id, { time: 0.2 }), s.id);
    const [, , w, h] = /viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/.exec(fishStyledSvg(fish, s.id)).slice(1).map(Number).concat();
    assert.ok(w > 0 && h > 0, s.id);
  }
});

test('names are not lost: the accessible label names the species and the style', () => {
  assert.match(fishStyledSvg(roster[0], 'painted'), /aria-label="Minnow, painted style"/);
});

test('fish spots and patterns are the same in every frame, so they never jump', () => {
  const spotted = roster.filter((f) => ['spots', 'mottled'].includes((f.look ?? f).pattern) || JSON.stringify(f).includes('spots') || JSON.stringify(f).includes('mottled'));
  assert.ok(spotted.length >= 3, 'the roster has spotted fish');
  const strip = (svg) => svg.replace(/p\d+/g, 'P').replace(/transform="translate\(-45 0\) rotate\([^)]*\)"/, '');
  for (const f of spotted) {
    const marks = (svg) => (strip(svg).match(/<circle cx="[^"]*" cy="[^"]*" r="[^"]*" fill="#[0-9a-f]{6}"\/>|<ellipse cx="[^"]*" cy="[^"]*" rx="[^"]*" ry="[^"]*" fill="#[0-9a-f]{6}" opacity="0.9"[^>]*>/gi) ?? []).join('|');
    const a = marks(fishStyledSvg(f, 'arcade', { time: 0, pxPerUnit: 0.6 }));
    const b = marks(fishStyledSvg(f, 'arcade', { time: 0.3, pxPerUnit: 0.6 }));
    assert.ok(a.length > 0);
    assert.equal(a, b, `${f.id}: spots moved between renders`);
  }
});
