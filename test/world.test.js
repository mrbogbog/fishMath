import { test } from 'node:test';
import assert from 'node:assert/strict';
import roster from '../src/fish.json' with { type: 'json' };
import scene from '../src/scene.json' with { type: 'json' };
import { createRng } from '../src/rng.js';
import { fishCollider, fishAnchor, fishSize } from '../src/fish-render.js';
import { createSwimmer, stepSwimmer, swimBounds, isOffscreen, exitMargin, waterTop, waterBottom } from '../src/swim.js';
import { hookBounds } from '../src/hook.js';
import { createWorld, stepWorld, hookedFish, releaseFish, catchFish } from '../src/world.js';

const idle = { pointer: null, click: false };
const mk = (seed = 1, options = {}) => ({ rng: createRng(seed + 1000), world: createWorld({ roster, scene, rng: createRng(seed), ...options }) });
const species = (id) => roster.find((s) => s.id === id);

/** A world with one fish at a known place and a sinking hook. */
function setup({ speciesId = 'bluegill', fishPos = { x: 500, y: 300 }, hookPos, assist = false, dir = 1 } = {}) {
  const { world, rng } = mk(3, { assist });
  const f = { ...createSwimmer(species(speciesId), 1, scene, createRng(5)), ...fishPos, baseY: fishPos.y, dir };
  return {
    rng,
    world: { ...world, fish: [f], hook: { phase: 'sinking', x: hookPos.x, y: hookPos.y, fishUid: null } },
  };
}

test('a new pond has the configured number of valid fish, within the rarity caps', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const { world } = mk(seed);
    assert.equal(world.fish.length, scene.fishCount);
    assert.equal(new Set(world.fish.map((f) => f.uid)).size, scene.fishCount, 'unique uids');
    const counts = {};
    for (const f of world.fish) {
      const s = species(f.speciesId);
      assert.ok(s, 'known species');
      counts[s.id] = (counts[s.id] ?? 0) + 1;
      assert.ok(counts[s.id] <= scene.maxPerSpecies[s.rarity], `${s.id} over its cap`);
    }
  }
});

test('the same seed gives the same pond', () => {
  assert.deepEqual(mk(9).world.fish, mk(9).world.fish);
  assert.notDeepEqual(mk(9).world.fish, mk(10).world.fish);
});

test('rare fish are, on average, rarer than common fish', () => {
  let rare = 0;
  let common = 0;
  for (let seed = 1; seed <= 200; seed++) {
    for (const f of mk(seed).world.fish) {
      const r = species(f.speciesId).rarity;
      if (r === 'rare') rare++;
      if (r === 'common') common++;
    }
  }
  assert.ok(common > rare * 2, `${common} common vs ${rare} rare`);
});

test('fish stay inside the water vertically for a long time, for every swim pattern', () => {
  for (const s of roster) {
    const rng = createRng(11);
    let f = createSwimmer(s, 1, scene, rng);
    for (let i = 0; i < 60 * 120; i++) {
      const time = i / 60;
      f = stepSwimmer(f, s, { time, scene, hook: { x: 0, y: 0 }, magnetActive: false, assist: false }, 1 / 60, rng);
      assert.ok(f.y >= waterTop(scene) - 1e-6 && f.y <= waterBottom(scene) + 1e-6, `${s.id} y=${f.y} at ${time}s`);
    }
  }
});

test('fish keep swimming the way they face: they cross the pond instead of turning at the edges', () => {
  const s = species('minnow');
  const rng = createRng(2);
  const b = swimBounds(scene, s);
  let f = { ...createSwimmer(s, 1, scene, rng), x: b.maxX - 0.1, dir: 1 };
  f = stepSwimmer(f, s, { time: 0, scene, hook: { x: 0, y: 0 }, magnetActive: false, assist: false }, 0.1, rng);
  assert.equal(f.dir, 1);
  assert.ok(f.x > b.maxX);
});

test('a fish is gone only once it is completely past the side it is heading for', () => {
  const s = species('bass');
  const r = scene.playX ?? { min: 0, max: scene.width };
  const m = exitMargin(scene, s);
  const base = createSwimmer(s, 1, scene, createRng(1));
  assert.equal(isOffscreen({ ...base, dir: 1, x: r.max + m - 1 }, scene, s), false);
  assert.equal(isOffscreen({ ...base, dir: 1, x: r.max + m + 1 }, scene, s), true);
  assert.equal(isOffscreen({ ...base, dir: -1, x: r.min - m - 1 }, scene, s), true);
  assert.equal(isOffscreen({ ...base, dir: 1, x: r.min - m - 1 }, scene, s), false, 'still entering');
});

test('an entering fish starts off to one side, heading in', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = species('trout');
    const f = createSwimmer(s, 1, scene, createRng(seed), true);
    assert.equal(isOffscreen(f, scene, s), false);
    assert.ok(f.dir > 0 ? f.x < 0 : f.x > scene.width, `starts outside (x=${f.x})`);
  }
});

test('fish swim across and leave, new fish arrive on a timer, and the pond stays near its usual number', () => {
  const { world, rng } = mk(7);
  let w = world;
  const uids = new Set(w.fish.map((f) => f.uid));
  let sum = 0;
  let samples = 0;
  for (let i = 0; i < 60 * 600; i++) {
    w = stepWorld(w, idle, 1 / 60, rng);
    for (const f of w.fish) uids.add(f.uid);
    if (i > 60 * 60 && i % 60 === 0) {
      sum += w.fish.length;
      samples++;
    }
  }
  assert.ok(uids.size > scene.fishCount * 4, `${uids.size} different fish passed through`);
  const average = sum / samples;
  assert.ok(Math.abs(average - scene.fishCount) < 3, `average ${average.toFixed(1)} fish (target ${scene.fishCount})`);
});

test('small fish arrive more often than large ones', () => {
  const { world, rng } = mk(9);
  let w = world;
  const seen = new Map();
  for (let i = 0; i < 60 * 1800; i++) {
    w = stepWorld(w, idle, 1 / 60, rng);
    for (const f of w.fish) seen.set(f.uid, f.speciesId);
  }
  const bySize = { small: 0, medium: 0, large: 0 };
  for (const id of seen.values()) bySize[species(id).sizeClass]++;
  assert.ok(bySize.small > bySize.medium && bySize.medium > bySize.large, JSON.stringify(bySize));
});

test('a fish wider than the pond still has a sensible swim range', () => {
  const huge = { ...scene, pxPerUnit: scene.pxPerUnit * 8 };
  const b = swimBounds(huge, species('koi'));
  assert.ok(Number.isFinite(b.minX) && b.minX <= b.maxX);
  const f = createSwimmer(species('koi'), 1, huge, createRng(1));
  assert.ok(Number.isFinite(f.x));
});

test('dart fish alternate slow cruising and fast bursts', () => {
  const s = species('pike');
  const rng = createRng(4);
  let f = createSwimmer(s, 1, scene, rng);
  const speeds = new Set();
  for (let i = 0; i < 60 * 20; i++) {
    const before = f.x;
    const dirBefore = f.dir;
    f = stepSwimmer(f, s, { time: i / 60, scene, hook: { x: 0, y: 0 }, magnetActive: false, assist: false }, 1 / 60, rng);
    if (f.dir === dirBefore) speeds.add(Math.round((Math.abs(f.x - before) * 60) / 10) * 10);
  }
  const slow = Math.min(...[...speeds].filter((v) => v > 0));
  assert.ok(Math.max(...speeds) > slow * 4, `speeds seen: ${[...speeds].sort((a, b) => a - b)}`);
});

test('hooking: touching a fish hooks it automatically and pins its mouth to the hook', () => {
  const { world, rng } = setup({ hookPos: { x: 500, y: 300 } });
  let w = stepWorld(world, idle, 1 / 60, rng);
  assert.equal(w.hook.phase, 'hooked');
  assert.equal(w.hook.fishUid, 1);
  assert.equal(hookedFish(w).uid, 1);
  for (let i = 0; i < 120; i++) w = stepWorld(w, idle, 1 / 60, rng);
  const c = fishCollider(species('bluegill'), { pxPerUnit: scene.pxPerUnit });
  const f = hookedFish(w);
  assert.ok(Math.abs(f.x + f.dir * c.halfW - w.hook.x) < 1, 'mouth at the hook');
  assert.equal(w.fish.length, 1);
});

test('a hook that is far from every fish does not bite', () => {
  const { world, rng } = setup({ hookPos: { x: 100, y: 500 } });
  let w = world;
  for (let i = 0; i < 30; i++) w = stepWorld(w, { pointer: { x: 100, y: 500 }, click: false }, 1 / 60, rng);
  assert.equal(w.hook.phase, 'sinking');
  assert.equal(hookedFish(w), null);
});

test('the bite radius is generous, and assist makes it bigger', () => {
  const c = fishCollider(species('bluegill'), { pxPerUnit: scene.pxPerUnit });
  const hookPos = { x: 500 + c.halfW + scene.bite.hookRadius * 1.4, y: 300 }; // just outside normal range, inside assist range
  for (const [assist, expected] of [[false, 'sinking'], [true, 'hooked']]) {
    const { world, rng } = setup({ hookPos, assist });
    // One tiny step so magnetism cannot move the fish noticeably.
    assert.equal(stepWorld(world, idle, 1e-4, rng).hook.phase, expected, `assist=${assist}`);
  }
});

test('magnetism pulls nearby fish toward the hook and turns them to face it, but leaves far fish alone', () => {
  const s = species('bluegill');
  const fish = { ...createSwimmer(s, 1, scene, createRng(5)), x: 480, y: 330, baseY: 330, dir: -1 };
  const ctx = (hook, on) => ({ time: 0, scene, hook, magnetActive: on, assist: false });
  const dist = (f, hook) => Math.hypot(f.x - hook.x, f.y - hook.y);
  const step = (hook, on) => stepSwimmer(fish, s, ctx(hook, on), 0.5, createRng(8));

  const nearHook = { x: 560, y: 380 }; // inside the magnet radius
  const on = step(nearHook, true);
  const off = step(nearHook, false);
  assert.ok(dist(on, nearHook) < dist(off, nearHook), 'pulled closer than a fish without magnetism');
  assert.equal(on.dir, 1, 'turned to face the hook');

  const farHook = { x: 480 + scene.magnet.radius + 200, y: 330 };
  assert.deepEqual(step(farHook, true), step(farHook, false), 'far fish are unaffected');
});

test('assist makes the magnet reach farther and pull harder', () => {
  const s = species('bluegill');
  const fish = { ...createSwimmer(s, 1, scene, createRng(5)), x: 400, y: 330, baseY: 330, dir: 1 };
  const hook = { x: 400 + scene.magnet.radius * 1.3, y: 330 }; // outside normal radius, inside assist radius
  const run = (assist, on) => stepSwimmer(fish, s, { time: 0, scene, hook, magnetActive: on, assist }, 0.5, createRng(8));
  assert.deepEqual(run(false, true), run(false, false), 'no pull without assist');
  assert.notDeepEqual(run(true, true), run(true, false), 'pulled with assist');
});

test('fish are not attracted to, or hooked by, a hook that is not sinking', () => {
  const { world, rng } = setup({ hookPos: { x: 500, y: 300 } });
  const idleHook = { ...world, hook: { ...world.hook, phase: 'rising' } };
  const w = stepWorld(idleHook, idle, 1 / 60, rng);
  assert.equal(hookedFish(w), null);
});

test('releasing a fish sends it swimming, makes it ignore the hook for a while, and returns the hook', () => {
  const { world, rng } = setup({ hookPos: { x: 500, y: 300 } });
  let w = stepWorld(world, idle, 1 / 60, rng);
  w = releaseFish(w);
  assert.equal(w.hook.phase, 'rising');
  assert.equal(w.fish.length, 1, 'still in the pond');
  assert.equal(w.fish[0].state, 'swimming');
  assert.ok(w.fish[0].ignoreUntil > w.time);
  // Put the hook back on top of it: it must not bite during the ignore window.
  w = { ...w, hook: { phase: 'sinking', x: w.fish[0].x, y: w.fish[0].y, fishUid: null } };
  w = stepWorld(w, idle, 1 / 60, rng);
  assert.equal(hookedFish(w), null, 'ignores the hook');
  // After the window it bites again.
  w = { ...w, time: w.fish[0].ignoreUntil + 0.1, hook: { phase: 'sinking', x: w.fish[0].x, y: w.fish[0].y, fishUid: null } };
  w = stepWorld(w, idle, 1e-4, rng);
  assert.equal(w.hook.phase, 'hooked');
});

test('catching removes the fish, records it, and sends the hook home; the pond refills by itself', () => {
  const { world, rng } = setup({ hookPos: { x: 500, y: 300 } });
  let w = stepWorld(world, idle, 1 / 60, rng);
  w = catchFish(w);
  assert.deepEqual(w.caught, ['bluegill']);
  assert.equal(w.fish.length, 0);
  assert.equal(w.hook.phase, 'rising');
  for (let i = 0; i < 60 * 120; i++) w = stepWorld(w, idle, 1 / 60, rng);
  assert.ok(w.fish.length > 0, 'new fish arrived');
});

test('release and catch do nothing when no fish is hooked', () => {
  const { world } = mk(1);
  assert.equal(releaseFish(world), world);
  assert.equal(catchFish(world), world);
});

test('stepping the world never mutates the previous world', () => {
  const { world, rng } = mk(6);
  const snapshot = structuredClone(world);
  stepWorld(world, { pointer: { x: 400, y: 300 }, click: true }, 1 / 60, rng);
  assert.deepEqual(world, snapshot);
});

test('a full cast: click to cast, steer onto a fish, and hook it', () => {
  const { world, rng } = setup({ speciesId: 'perch', fishPos: { x: 700, y: 300 }, hookPos: { x: scene.hook.home.x, y: scene.hook.home.y } });
  let w = { ...world, hook: { ...world.hook, phase: 'idle' } };
  w = stepWorld(w, { pointer: { x: 700, y: 300 }, click: true }, 1 / 60, rng);
  assert.equal(w.hook.phase, 'sinking');
  for (let i = 0; i < 60 * 15 && w.hook.phase === 'sinking'; i++) w = stepWorld(w, { pointer: { x: w.fish[0].x, y: w.fish[0].y }, click: false }, 1 / 60, rng);
  assert.equal(w.hook.phase, 'hooked');
});

test('collider and anchor helpers are consistent with the drawn image', () => {
  for (const s of roster) {
    const size = fishSize(s);
    for (const flip of [false, true]) {
      const a = fishAnchor(s, { flip });
      assert.ok(a.x > 0 && a.x < size.width && a.y > 0 && a.y < size.height, `${s.id} anchor inside image`);
    }
    const c = fishCollider(s);
    assert.ok(c.halfW * 2 < size.width, `${s.id} body narrower than the image`);
    assert.ok(c.halfH * 2 < size.height, `${s.id} body shorter than the image`);
    // Flipping mirrors where the body center sits horizontally.
    assert.ok(Math.abs(fishAnchor(s, { flip: false }).x + fishAnchor(s, { flip: true }).x - size.width) < 1e-6);
  }
});

// --- Fight depth mapping (milestone 5) ---
import { fightDepthY, fightX } from '../src/world.js';

test('fight depth is continuous at the bite, rises with progress, and reaches the surface at 1', () => {
  const startY = 350;
  const p0 = 0.15;
  assert.equal(fightDepthY(scene, startY, p0, p0), startY, 'no jump when the fight starts');
  let prev = Infinity;
  for (let p = 0; p <= 1.0001; p += 0.05) {
    const y = fightDepthY(scene, startY, Math.min(p, 1), p0);
    assert.ok(y <= prev + 1e-9, `monotonic at p=${p.toFixed(2)}`);
    prev = y;
  }
  const top = scene.surfaceY + scene.fight.topOffset;
  assert.equal(fightDepthY(scene, startY, 1, p0), top);
});

test('a fish that is losing dives deeper but never below the seabed', () => {
  const p0 = 0.15;
  assert.ok(fightDepthY(scene, 300, 0, p0) > 300);
  for (const startY of [200, 350, 500, 545]) {
    assert.ok(fightDepthY(scene, startY, 0, p0) <= Math.max(startY, scene.floorY - scene.fight.floorClearance) + 1e-9);
  }
});

test('a fish hooked near the surface is not pushed under water as progress grows', () => {
  const startY = scene.surfaceY - 5;
  for (let p = 0.15; p <= 1; p += 0.1) assert.ok(fightDepthY(scene, startY, p, 0.15) <= startY + 1e-9);
});

test('fight x is unchanged at and below the start, and moves toward the angler as progress grows', () => {
  const p0 = 0.15;
  assert.equal(fightX(scene, 800, 0, p0), 800);
  assert.equal(fightX(scene, 800, p0, p0), 800);
  const end = fightX(scene, 800, 1, p0);
  assert.ok(end < 800 && end > scene.hook.rodTip.x);
});

test('during a fight, stepWorld places the hooked fish and hook by the fight progress', () => {
  const { world, rng } = setup({ hookPos: { x: 500, y: 300 } });
  let w = stepWorld(world, idle, 1 / 60, rng);
  assert.equal(w.hook.phase, 'hooked');
  const startProgress = 0.15;
  const at = (progress) => {
    let x = w;
    for (let i = 0; i < 90; i++) x = stepWorld(x, { ...idle, fight: { progress, startProgress } }, 1 / 60, rng);
    return x;
  };
  const low = at(0.3);
  const high = at(0.9);
  assert.ok(high.hook.y < low.hook.y, 'higher progress, higher hook');
  assert.ok(Math.abs(hookedFish(high).y - high.hook.y) < 4, 'fish follows the hook');
  assert.ok(Math.abs(high.hook.startY - 300) < 5, 'remembers where it was hooked');
});

test('fish and the hook use the whole window when the play range is widened', () => {
  const wide = { ...scene, playX: { min: -300, max: 1300 } };
  const s = roster[0];
  assert.ok(swimBounds(wide, s).minX < swimBounds(scene, s).minX - 250);
  assert.ok(swimBounds(wide, s).maxX > swimBounds(scene, s).maxX + 250);
  assert.ok(exitMargin(wide, s) > 0);
  assert.ok(hookBounds(wide).minX < 0 && hookBounds(wide).maxX > scene.width);
});
