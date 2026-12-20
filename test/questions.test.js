import { test } from 'node:test';
import assert from 'node:assert/strict';
import presets from '../src/presets.json' with { type: 'json' };
import { createGenerator, distractorCandidates, normalizeSettings, OPERATIONS } from '../src/questions.js';
import { createRng } from '../src/rng.js';

const LEVELS = Object.keys(presets);
const COMPUTE = {
  add: (a, b) => a + b,
  sub: (a, b) => a - b,
  mul: (a, b) => a * b,
  div: (a, b) => a / b,
};

function sample(settings, n = 500, seed = 1) {
  const gen = createGenerator(settings, createRng(seed));
  return Array.from({ length: n }, () => gen.next());
}

test('every question is well-formed, for every level and operation', () => {
  for (const level of LEVELS) {
    for (const op of OPERATIONS) {
      const expectedChoices = presets[level].choices;
      for (const q of sample({ level, operations: [op] })) {
        const ctx = `${level}/${op}: ${q.text}`;
        assert.equal(q.op, op, ctx);
        assert.equal(q.answer, COMPUTE[op](q.a, q.b), `${ctx} answer is correct`);
        assert.equal(q.choices.length, expectedChoices, `${ctx} choice count`);
        assert.equal(new Set(q.choices).size, q.choices.length, `${ctx} choices unique`);
        assert.equal(q.choices.filter((c) => c === q.answer).length, 1, `${ctx} exactly one correct choice`);
        assert.equal(q.choices[q.correctIndex], q.answer, `${ctx} correctIndex`);
        assert.deepEqual(q.choices, [...q.choices].sort((x, y) => x - y), `${ctx} sorted`);
        for (const c of q.choices) assert.ok(Number.isInteger(c) && c >= 0, `${ctx} choice ${c} is a non-negative integer`);
      }
    }
  }
});

test('subtraction is never negative or zero, and division is exact with no zero divisor', () => {
  for (const level of LEVELS) {
    for (const q of sample({ level, operations: ['sub'] })) assert.ok(q.answer >= 1, q.text);
    for (const q of sample({ level, operations: ['div'] })) {
      assert.ok(q.b >= 1, q.text);
      assert.equal(q.a % q.b, 0, q.text);
      assert.ok(q.answer >= 1, q.text);
    }
  }
});

test('beginner and easy addition/subtraction stay within 10 and 20', () => {
  for (const q of sample({ level: 'beginner', operations: ['add', 'sub'] })) {
    assert.ok(Math.max(q.a, q.b, q.answer) <= 10, q.text);
  }
  for (const q of sample({ level: 'easy', operations: ['add', 'sub'] })) {
    assert.ok(Math.max(q.a, q.b, q.answer) <= 20, q.text);
  }
});

test('medium multiplication always uses a factor of 2, 5, or 10', () => {
  for (const q of sample({ level: 'medium', operations: ['mul'] })) {
    assert.ok([2, 5, 10].includes(q.a), q.text);
    assert.ok(q.b >= 1 && q.b <= 10, q.text);
  }
});

test('medium division is the inverse of the 2, 5, 10 tables', () => {
  for (const q of sample({ level: 'medium', operations: ['div'] })) {
    assert.ok([2, 5, 10].includes(q.b) || [2, 5, 10].includes(q.answer), q.text);
  }
});

test('hard multiplication stays within the 12 times table', () => {
  const qs = sample({ level: 'hard', operations: ['mul'] }, 2000);
  for (const q of qs) assert.ok(q.a <= 12 && q.b <= 12, q.text);
  assert.ok(qs.some((q) => q.a === 12 || q.b === 12), 'reaches 12');
});

test('the same question never appears twice in a row, including swapped operands', () => {
  const qs = sample({ level: 'beginner', operations: ['add'] }, 2000);
  const key = (q) => [q.op, ...[q.a, q.b].sort((x, y) => x - y)].join(':');
  for (let i = 1; i < qs.length; i++) assert.notEqual(key(qs[i]), key(qs[i - 1]), `${i}: ${qs[i].text}`);
});

test('a seeded rng gives a reproducible sequence, and different seeds differ', () => {
  const a = sample({ level: 'medium' }, 50, 7);
  const b = sample({ level: 'medium' }, 50, 7);
  const c = sample({ level: 'medium' }, 50, 8);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('mixed mode uses every selected operation', () => {
  const ops = new Set(sample({ level: 'easy', operations: ['add', 'sub', 'mul', 'div'] }).map((q) => q.op));
  assert.deepEqual([...ops].sort(), [...OPERATIONS].sort());
});

test('the choices setting overrides the level default', () => {
  for (const q of sample({ level: 'beginner', choices: 4 })) assert.equal(q.choices.length, 4);
  for (const q of sample({ level: 'hard', choices: 3 })) assert.equal(q.choices.length, 3);
});

test('3 + 4 offers the distractors from the spec: off-by-one and the wrong-operation answer', () => {
  const values = distractorCandidates('add', 3, 4, 7).map((d) => d.value);
  assert.ok(values.includes(6) && values.includes(8), 'off by one');
  assert.ok(values.includes(12), '3 x 4');
  assert.ok(values.includes(1), '4 - 3');
});

test('two-digit answers can offer swapped digits', () => {
  const swapped = distractorCandidates('add', 10, 14, 24).filter((d) => d.kind === 'swapped-digits');
  assert.deepEqual(swapped.map((d) => d.value), [42]);
  const three = distractorCandidates('add', 100, 35, 135).filter((d) => d.kind === 'swapped-digits');
  assert.deepEqual(three.map((d) => d.value), [153]);
});

test('multiplication offers neighboring table facts as distractors', () => {
  const values = distractorCandidates('mul', 6, 7, 42).map((d) => d.value);
  assert.ok(values.includes(36) && values.includes(48), '42 -/+ 6');
  assert.ok(values.includes(35) && values.includes(49), '42 -/+ 7');
});

test('display and spoken text', () => {
  const q = sample({ level: 'hard', operations: ['div'] }, 1)[0];
  assert.match(q.text, /^\d+ \u00f7 \d+$/);
  assert.match(q.spokenText, /^\d+ divided by \d+$/);
});

test('invalid settings throw', () => {
  assert.throws(() => normalizeSettings({ level: 'impossible' }), /Unknown level/);
  assert.throws(() => normalizeSettings({ operations: ['pow'] }), /Unknown operation/);
  assert.throws(() => normalizeSettings({ choices: 5 }), /choices must be 3 or 4/);
});
