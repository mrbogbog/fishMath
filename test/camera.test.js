import { test } from 'node:test';
import assert from 'node:assert/strict';
import scene from '../src/scene.json' with { type: 'json' };
import { fullView, cameraTarget, easeCamera, viewBoxAttr, playRange } from '../src/camera.js';

const inside = (v) => v.x >= -1e-9 && v.y >= -1e-9 && v.x + v.w <= scene.width + 1e-9 && v.y + v.h <= scene.height + 1e-9;
const aspect = (v) => v.w / v.h;

test('the full view is the whole scene', () => {
  assert.deepEqual(fullView(scene), { x: 0, y: 0, w: scene.width, h: scene.height });
});

test('zoom 1 shows the whole scene, whatever the focus', () => {
  assert.deepEqual(cameraTarget(scene, { x: 123, y: 456 }, 1, 0.1), fullView(scene));
});

test('a zoomed view keeps the aspect ratio and stays inside the scene, for any focus', () => {
  for (const zoom of [1.1, 1.3, 2, 4]) {
    for (let x = -100; x <= 1100; x += 100) {
      for (let y = -100; y <= 700; y += 100) {
        const v = cameraTarget(scene, { x, y }, zoom, 0.1);
        assert.ok(inside(v), `zoom ${zoom} focus ${x},${y}`);
        assert.ok(Math.abs(aspect(v) - scene.width / scene.height) < 1e-9);
        assert.ok(Math.abs(v.w - scene.width / zoom) < 1e-9);
      }
    }
  }
});

test('zoom below 1 is treated as 1', () => {
  assert.deepEqual(cameraTarget(scene, { x: 500, y: 300 }, 0.5), fullView(scene));
});

test('the view centers on the focus when there is room, with lift putting the focus below center', () => {
  const v = cameraTarget(scene, { x: 500, y: 300 }, 2, 0.1);
  assert.equal(v.x + v.w / 2, 500);
  assert.ok(v.y + v.h / 2 < 300, 'view center is above the focus');
  assert.ok(Math.abs(v.y + v.h / 2 - (300 - 0.1 * v.h)) < 1e-9);
});

test('easing converges on the target without overshooting, and never leaves the scene', () => {
  const target = cameraTarget(scene, { x: 800, y: 400 }, 1.3, 0.1);
  let v = fullView(scene);
  let prev = Math.abs(v.w - target.w);
  for (let i = 0; i < 600; i++) {
    v = easeCamera(v, target, 1 / 60, 3);
    assert.ok(inside(v));
    const err = Math.abs(v.w - target.w);
    assert.ok(err <= prev + 1e-12, 'monotonic');
    prev = err;
  }
  for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(v[k] - target[k]) < 1e-3, k);
});

test('easing is frame-rate independent', () => {
  const target = cameraTarget(scene, { x: 800, y: 400 }, 1.3);
  let a = fullView(scene);
  let b = fullView(scene);
  for (let i = 0; i < 60; i++) a = easeCamera(a, target, 1 / 60);
  for (let i = 0; i < 30; i++) b = easeCamera(b, target, 1 / 30);
  for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(a[k] - b[k]) < 1e-6, k);
});

test('viewBox text has four numbers', () => {
  assert.match(viewBoxAttr(cameraTarget(scene, { x: 500, y: 300 }, 1.3)), /^-?\d+(\.\d+)? -?\d+(\.\d+)? \d+(\.\d+)? \d+(\.\d+)?$/);
});

test('a wider window shows more at the sides, a taller one more above; the play area always fits', () => {
  const wide = fullView(scene, 2.4);
  assert.ok(wide.x < 0 && wide.x + wide.w > scene.width && wide.h === scene.height);
  assert.ok(Math.abs(wide.w / wide.h - 2.4) < 1e-9);
  const tall = fullView(scene, 1);
  assert.ok(tall.y < 0 && tall.y + tall.h === scene.height && tall.w === scene.width);
  assert.ok(Math.abs(tall.w / tall.h - 1) < 1e-9);
});

test('extreme window shapes are limited', () => {
  assert.equal(fullView(scene, 50).w / fullView(scene, 50).h, 3);
  assert.equal(fullView(scene, 0.01).w / fullView(scene, 0.01).h, 0.75);
});

test('a zoomed camera keeps the window shape and stays inside the full view', () => {
  const full = fullView(scene, 2);
  for (const focus of [{ x: 0, y: 0 }, { x: 500, y: 300 }, { x: 1000, y: 600 }]) {
    const v = cameraTarget(scene, focus, 1.3, 0.1, 2);
    assert.ok(Math.abs(v.w / v.h - 2) < 1e-9);
    assert.ok(v.x >= full.x - 1e-9 && v.y >= full.y - 1e-9 && v.x + v.w <= full.x + full.w + 1e-9 && v.y + v.h <= full.y + full.h + 1e-9);
  }
});

test('the play range is the play area unless the game widens it', () => {
  assert.deepEqual(playRange(scene), { min: 0, max: scene.width });
  assert.deepEqual(playRange({ ...scene, playX: { min: -200, max: 1200 } }), { min: -200, max: 1200 });
});
