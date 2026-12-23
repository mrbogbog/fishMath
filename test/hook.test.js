import { test } from 'node:test';
import assert from 'node:assert/strict';
import scene from '../src/scene.json' with { type: 'json' };
import { createHook, stepHook, hookBounds } from '../src/hook.js';

const bounds = hookBounds(scene);
const cfg = scene.hook;
const none = { pointer: null, click: false };
const run = (hook, input, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds; t += dt) hook = stepHook(hook, input, dt, cfg, bounds);
  return hook;
};

test('the hook starts idle at home', () => {
  const h = createHook(cfg);
  assert.deepEqual([h.phase, h.x, h.y], ['idle', cfg.home.x, cfg.home.y]);
});

test('idle does nothing until a click, which casts', () => {
  const h = createHook(cfg);
  assert.equal(run(h, { pointer: { x: 600, y: 400 }, click: false }, 2), h);
  assert.equal(stepHook(h, { pointer: null, click: true }, 0.016, cfg, bounds).phase, 'sinking');
});

test('with no pointer the hook sinks straight down, slowly, then floats back up at no cost', () => {
  let h = stepHook(createHook(cfg), { pointer: null, click: true }, 0.016, cfg, bounds);
  const x = h.x;
  h = run(h, none, 1);
  assert.equal(h.x, x, 'no sideways drift');
  assert.ok(h.y - cfg.home.y <= cfg.maxSinkSpeed * 1.05, 'sink speed is capped');
  let risingSeen = false;
  for (let t = 0; t < 10 && h.phase !== 'idle'; t += 1 / 60) {
    h = stepHook(h, none, 1 / 60, cfg, bounds);
    if (h.phase === 'rising') risingSeen = true;
  }
  assert.ok(risingSeen, 'reached the bottom and started rising');
  assert.ok(h.y <= bounds.floorY, 'never went below the floor');
  assert.equal(h.phase, 'idle');
  assert.deepEqual([h.x, h.y], [cfg.home.x, cfg.home.y]);
});

test('the hook eases toward the pointer instead of snapping', () => {
  let h = stepHook(createHook(cfg), { pointer: null, click: true }, 0.016, cfg, bounds);
  const target = { x: 700, y: 300 };
  const first = stepHook(h, { pointer: target, click: false }, 0.016, cfg, bounds);
  assert.ok(first.x > h.x && first.x < target.x, 'moved part of the way');
  const later = run(h, { pointer: target, click: false }, 6);
  assert.ok(Math.hypot(later.x - target.x, later.y - target.y) < 8, 'arrives near the pointer');
  assert.equal(later.phase, 'sinking');
});

test('movement speed is capped in every direction', () => {
  let h = { ...createHook(cfg), phase: 'sinking', x: 100, y: 200 };
  const dt = 1 / 60;
  for (let i = 0; i < 120; i++) {
    const next = stepHook(h, { pointer: { x: 900, y: 500 }, click: false }, dt, cfg, bounds);
    assert.ok(Math.abs(next.x - h.x) <= cfg.maxSpeedX * dt + 1e-9);
    assert.ok(next.y - h.y <= cfg.maxSinkSpeed * dt + 1e-9);
    h = next;
  }
  h = { ...h, y: 450 };
  const up = stepHook(h, { pointer: { x: h.x, y: 150 }, click: false }, dt, cfg, bounds);
  assert.ok(h.y - up.y <= cfg.maxRiseSpeed * dt + 1e-9);
});

test('the pointer is clamped to the water, so the hook never leaves the pond', () => {
  const h = { ...createHook(cfg), phase: 'sinking', x: 500, y: 300 };
  const out = run(h, { pointer: { x: -500, y: -500 }, click: false }, 20);
  assert.ok(out.x >= bounds.minX - 1e-6 && out.y >= bounds.surfaceY - 1e-6);
});

test('a click while sinking pulls the hook back (early pull-back)', () => {
  const h = { ...createHook(cfg), phase: 'sinking', x: 500, y: 300 };
  const pulled = stepHook(h, { pointer: null, click: true }, 0.016, cfg, bounds);
  assert.equal(pulled.phase, 'rising');
  assert.equal(run(pulled, none, 10).phase, 'idle');
});

test('a click while rising is ignored', () => {
  const h = { ...createHook(cfg), phase: 'rising', x: 500, y: 300 };
  assert.equal(stepHook(h, { pointer: null, click: true }, 0.016, cfg, bounds).phase, 'rising');
});

test('a hooked hook ignores input', () => {
  const h = { ...createHook(cfg), phase: 'hooked', x: 500, y: 300, fishUid: 3 };
  assert.equal(stepHook(h, { pointer: { x: 10, y: 10 }, click: true }, 0.016, cfg, bounds), h);
});

// --- touch gestures ---
import { startGesture, moveGesture, isTap, releasePullsBack, TAP_MAX_MS, TAP_MAX_MOVE_PX } from '../src/gesture.js';

test('a short press that stays put is a tap; a drag or a long press is not', () => {
  const g = startGesture(100, 100, 0, false);
  assert.equal(isTap(g, TAP_MAX_MS - 1), true);
  assert.equal(isTap(g, TAP_MAX_MS + 1), false);
  assert.equal(isTap(moveGesture(g, 100 + TAP_MAX_MOVE_PX + 1, 100), 100), false);
  assert.equal(isTap(moveGesture(g, 103, 102), 100), true);
});

test('releasing pulls the hook back only after a quick tap on a sinking hook that this press did not cast', () => {
  const tap = startGesture(0, 0, 0, false);
  assert.equal(releasePullsBack(tap, 100, 'sinking'), true);
  assert.equal(releasePullsBack(tap, 100, 'idle'), false);
  assert.equal(releasePullsBack(tap, 100, 'hooked'), false);
  assert.equal(releasePullsBack(startGesture(0, 0, 0, true), 100, 'sinking'), false, 'the casting tap');
  assert.equal(releasePullsBack(moveGesture(tap, 80, 0), 100, 'sinking'), false, 'a drag');
});
