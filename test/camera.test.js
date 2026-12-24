import { test } from 'node:test';
import assert from 'node:assert/strict';
import scene from '../src/scene.json' with { type: 'json' };
import { fullView, cameraTarget, easeCamera, viewBoxAttr, playRange, playBounds, viewSize, waterDepthExtra, worldBottom, FIGHT_BOTTOM_PAD } from '../src/camera.js';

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

test('a wider window shows more at the sides, a taller one more water below; the play area always fits at its height', () => {
  const wide = fullView(scene, 2.4);
  assert.ok(wide.x < 0 && wide.x + wide.w > scene.width && wide.h === scene.height);
  assert.ok(Math.abs(wide.w / wide.h - 2.4) < 1e-9);
  const tall = fullView(scene, 1.45);
  assert.ok(tall.y === 0 && tall.h > scene.height && tall.w === scene.width, 'extra height is below, never sky');
  assert.ok(Math.abs(tall.w / tall.h - 1.45) < 1e-9);
});

test('a phone in portrait sees a slice of the pond, closer up, that follows the focus', () => {
  const phone = fullView(scene, 0.5, 500);
  assert.ok(phone.w < scene.width / 2 && phone.h <= 800 && phone.y === 0 && phone.h > scene.height);
  assert.ok(Math.abs(phone.w / phone.h - 0.5) < 1e-9);
  assert.ok(Math.abs(phone.x + phone.w / 2 - 500) < 1e-9, 'centered on the focus');
  assert.equal(fullView(scene, 0.5, -999).x, 0, 'never left of the pond');
  assert.equal(fullView(scene, 0.5, 9999).x + phone.w, scene.width, 'never right of the pond');
});

test('the view changes smoothly with the window shape (no jump between portrait and landscape)', () => {
  let prev = viewSize(scene, 0.5);
  for (let a = 0.5; a <= 2.5; a += 0.01) {
    const v = viewSize(scene, a);
    assert.ok(Math.abs(v.w - prev.w) < 25 && Math.abs(v.h - prev.h) < 25, `jump at ${a.toFixed(2)}`);
    prev = v;
  }
});

test('the play range: all of a wide view, a stretch a bit wider than a phone screen', () => {
  const wide = playBounds(scene, 2);
  assert.ok(wide.min < 0 && wide.max > scene.width);
  const phone = playBounds(scene, 0.5);
  const v = viewSize(scene, 0.5);
  assert.ok(phone.max - phone.min >= v.w * 1.5 && phone.max - phone.min < scene.width);
  assert.ok(Math.abs((phone.min + phone.max) / 2 - scene.width / 2) < 1e-9);
});

test('extreme window shapes are limited', () => {
  assert.equal(viewSize(scene, 50).w / viewSize(scene, 50).h, 3);
  assert.equal(viewSize(scene, 0.01).w / viewSize(scene, 0.01).h, 0.4);
});

test('on a phone the fight camera can put a deep fish near the top of the screen', () => {
  const v = cameraTarget(scene, { x: 500, y: 500 }, 1.3, -0.4, 0.5, FIGHT_BOTTOM_PAD);
  const fishAt = (500 - v.y) / v.h;
  assert.ok(fishAt > 0.05 && fishAt < 0.2, `fish at ${fishAt}`);
  const without = cameraTarget(scene, { x: 500, y: 500 }, 1.3, -0.4, 0.5, 0);
  assert.ok((500 - without.y) / without.h > 0.3, 'clamped at the seabed without the extra room');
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

test('a tall window gets a deeper pond, in steps of 10; a wide one keeps the base depth', () => {
  assert.equal(waterDepthExtra(scene, 2.4), 0);
  assert.equal(waterDepthExtra(scene), 0);
  assert.equal(waterDepthExtra(scene, 1.45) % 10, 0);
  assert.ok(waterDepthExtra(scene, 1.45) > 0);
  assert.equal(waterDepthExtra(scene, 0.5), 800 - scene.height);
  assert.ok(waterDepthExtra(scene, 0.3) <= 800 - scene.height, 'capped');
});

test('with a deeper floor the whole pond is in view and the fight camera can still look below it', () => {
  const deep = { ...scene, baseFloorY: scene.floorY, floorY: scene.floorY + 200 };
  assert.equal(worldBottom(deep), scene.height + 200);
  assert.equal(worldBottom(scene), scene.height);
  const v = fullView(deep, 0.5, 500);
  assert.ok(v.y + v.h <= worldBottom(deep) + 1e-9);
  const t = cameraTarget(deep, { x: 500, y: deep.floorY }, 1.3, -0.4, 0.5, 450);
  assert.ok(t.y + t.h > deep.floorY, 'sees below the seabed');
});
