import { test } from 'node:test';
import assert from 'node:assert/strict';
import realTuning from '../src/tuning.json' with { type: 'json' };
import { resolveParams, createFight, step, answer } from '../src/fight.js';

// The model tests run with no intro grace, so the grace boundary is exact; the intro has its own test below.
const tuning = { ...realTuning, defaults: { ...realTuning.defaults, introSeconds: 0 } };
const D = tuning.defaults;
const near = (actual, expected, eps = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < eps, `expected ${actual} to be within ${eps} of ${expected}`);

test('resolveParams applies size class multipliers to defaults', () => {
  const p = resolveParams({ sizeClass: 'large' }, tuning);
  const L = tuning.sizeClasses.large;
  near(p.pullPerCorrect, D.pullPerCorrect * L.pullMult);
  near(p.drainPerSecond, D.drainPerSecond * L.drainMult);
  assert.equal(p.graceSeconds, L.graceSeconds);
  assert.equal(p.startProgress, D.startProgress);
});

test('per-fish overrides beat size class values', () => {
  const p = resolveParams({ sizeClass: 'small', fight: { graceSeconds: 9, pullPerCorrect: 0.1 } }, tuning);
  assert.equal(p.graceSeconds, 9);
  assert.equal(p.pullPerCorrect, 0.1);
});

test('Relaxed Mode removes drain even when a fish overrides it', () => {
  const p = resolveParams({ sizeClass: 'large', fight: { drainPerSecond: 0.5 } }, tuning, { relaxed: true });
  assert.equal(p.drainPerSecond, 0);
});

test('unknown size class throws', () => {
  assert.throws(() => resolveParams({ sizeClass: 'huge' }, tuning), /Unknown sizeClass/);
});

test('fight starts at startProgress and is fighting', () => {
  const s = createFight(resolveParams({ sizeClass: 'small' }, tuning));
  assert.equal(s.progress, D.startProgress);
  assert.equal(s.status, 'fighting');
});

test('no drain during the grace window', () => {
  const p = resolveParams({ sizeClass: 'small' }, tuning);
  const s = step(createFight(p), p, p.graceSeconds - 0.1);
  assert.equal(s.progress, D.startProgress);
});

test('drain starts after grace and is exact across a grace boundary', () => {
  const p = resolveParams({ sizeClass: 'small' }, tuning);
  // Grace window, then 2s of drain. One big step must equal the exact value.
  const s = step(createFight(p), p, p.graceSeconds + 2);
  near(s.progress, D.startProgress - p.drainPerSecond * 2);
});

test('splitting time into small steps gives the same result as one step', () => {
  const p = resolveParams({ sizeClass: 'medium' }, tuning);
  let a = createFight(p);
  for (let i = 0; i < 100; i++) a = step(a, p, 0.1);
  const b = step(createFight(p), p, 10);
  near(a.progress, b.progress, 1e-9);
});

test('correct answer pulls up and resets the grace timer', () => {
  const p = resolveParams({ sizeClass: 'small' }, tuning);
  let s = step(createFight(p), p, p.graceSeconds + 2);
  s = answer(s, p, true);
  near(s.progress, D.startProgress - p.drainPerSecond * 2 + p.pullPerCorrect);
  assert.equal(s.sinceQuestion, 0);
});

test('wrong answer applies penalty and keeps the question timer running', () => {
  const p = resolveParams({ sizeClass: 'small' }, tuning);
  let s = step(createFight(p), p, 3);
  s = answer(s, p, false);
  near(s.progress, D.startProgress - p.wrongPenalty);
  assert.equal(s.sinceQuestion, 3);
});

test('reaching 1 is a caught fish and progress is clamped', () => {
  const p = resolveParams({ sizeClass: 'small' }, tuning);
  let s = createFight(p);
  for (let i = 0; i < 10; i++) s = answer(s, p, true);
  assert.equal(s.status, 'caught');
  assert.equal(s.progress, 1);
});

test('draining to 0 is an escape', () => {
  const p = resolveParams({ sizeClass: 'small' }, tuning);
  const s = step(createFight(p), p, 60);
  assert.equal(s.status, 'escaped');
  assert.equal(s.progress, 0);
});

test('Relaxed Mode never drains', () => {
  const p = resolveParams({ sizeClass: 'large' }, tuning, { relaxed: true });
  const s = step(createFight(p), p, 10000);
  assert.equal(s.status, 'fighting');
  assert.equal(s.progress, D.startProgress);
});

test('finished fights ignore further input', () => {
  const p = resolveParams({ sizeClass: 'small' }, tuning);
  const escaped = step(createFight(p), p, 60);
  assert.equal(answer(escaped, p, true), escaped);
  assert.equal(step(escaped, p, 5), escaped);
});

test('state is never mutated', () => {
  const p = resolveParams({ sizeClass: 'small' }, tuning);
  const s0 = createFight(p);
  const snapshot = { ...s0 };
  step(s0, p, 10);
  answer(s0, p, true);
  assert.deepEqual(s0, snapshot);
});

test('the first question gets extra intro time before the fish starts pulling away', () => {
  const p = resolveParams({ sizeClass: 'small' }, realTuning);
  assert.ok(p.introSeconds > 0);
  const quiet = step(createFight(p), p, p.introSeconds + p.graceSeconds - 0.1);
  assert.equal(quiet.progress, p.startProgress, 'no drain during intro + grace');
  const later = step(createFight(p), p, p.introSeconds + p.graceSeconds + 2);
  near(later.progress, p.startProgress - p.drainPerSecond * 2);
  // After an answer the next question only gets the normal grace.
  const next = answer(createFight(p), p, true);
  assert.equal(next.sinceQuestion, 0);
});
