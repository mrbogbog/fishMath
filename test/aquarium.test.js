import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  defaultTank, sanitizeTank, tankSlots, slotProgress, fitTank, setFishCount, equipTank, setTankScale, tankUnlocked,
  createTankFish, stepTankFish, stepTank, dropFood, stepFood, tankFishBox, fishInTank, TANK_W, FLOOR_Y, MAX_SLOTS, FOOD_MAX,
} from '../src/aquarium.js';
import { TANK_ITEMS, TANK_SLOTS } from '../src/tank-items.js';
import { tankSceneSvg, tankItemSvg, aquariumPanelHtml, slotsHtml, slidersHtml } from '../src/aquarium-view.js';
import { defaultProfile, sanitizeProfile } from '../src/profiles.js';
import { createRng } from '../src/rng.js';

const roster = JSON.parse(readFileSync(new URL('../src/fish.json', import.meta.url)));
const byId = Object.fromEntries(roster.map((f) => [f.id, f]));
const ids = roster.map((f) => f.id);
const caught = (...list) => ({ counts: Object.fromEntries(list.map((id) => [id, 1])), unseen: [] });

test('one more fish slot every three stars, starting with three', () => {
  assert.equal(tankSlots(0), 3);
  assert.equal(tankSlots(2), 3);
  assert.equal(tankSlots(3), 4);
  assert.equal(tankSlots(9), 6);
  assert.equal(tankSlots(1e6), MAX_SLOTS);
});

test('slot progress counts the part of a star already earned', () => {
  const p = slotProgress(4, 0.5); // 1.5 of 3 stars toward the next slot
  assert.equal(p.slots, 4);
  assert.equal(p.nextAtStars, 6);
  assert.equal(p.starsToGo, 2);
  assert.ok(Math.abs(p.fraction - 0.5) < 1e-9);
  assert.equal(slotProgress(1e6).full, true);
});

test('a saved tank is cleaned up', () => {
  const t = sanitizeTank({ fish: { minnow: 2, nope: 5, perch: -1, trout: 1.5 }, size: 9999, speed: 'fast', items: { decor: 'nope', plants: null, bubbler: 'clam', sand: 'x' }, touched: true }, ids);
  assert.deepEqual(t.fish, { minnow: 2 });
  assert.equal(t.size, 300);
  assert.equal(t.speed, 100);
  assert.equal(t.items.decor, null);
  assert.equal(t.items.bubbler, 'clam');
  assert.equal(t.items.sand, 'plain');
  assert.deepEqual(sanitizeTank(undefined), defaultTank());
  assert.equal(setTankScale(defaultTank(), 'size', 10).size, 50);
  assert.equal(setTankScale(defaultTank(), 'speed', 123).speed, 125);
});

test('an untouched tank stocks itself with caught fish, within the slots', () => {
  const t = fitTank(defaultTank(), { collection: caught('minnow', 'bluegill', 'perch', 'trout'), stars: 0, slots: 3 });
  assert.equal(fishInTank(t), 3);
  assert.equal(fitTank(defaultTank(), { collection: caught(), stars: 0, slots: 3 }).fish.minnow, undefined);
});

test('choosing fish: only caught species, never more than the slots', () => {
  const rules = { collection: caught('minnow', 'perch'), slots: 3 };
  let t = setFishCount(defaultTank(), 'minnow', 2, rules);
  assert.equal(t.fish.minnow, 2);
  assert.equal(t.touched, true);
  t = setFishCount(t, 'perch', 5, rules);
  assert.equal(t.fish.perch, 1); // only one slot was left
  assert.equal(setFishCount(t, 'trout', 1, rules), t); // never caught
  t = setFishCount(t, 'minnow', 0, rules);
  assert.equal(t.fish.minnow, undefined);
  // Once chosen, the tank does not restock itself, and fewer slots trims it.
  const fit = fitTank(t, { collection: caught('minnow', 'perch', 'trout'), stars: 0, slots: 3 });
  assert.deepEqual(fit.fish, { perch: 1 });
});

test('tank items: starters are free, the rest unlock with stars, and none of the defaults need stars', () => {
  for (const slot of TANK_SLOTS) {
    const list = TANK_ITEMS[slot.id];
    assert.ok(list.length >= 10, `${slot.id} has plenty of items`);
    assert.equal(new Set(list.map((i) => i.id)).size, list.length, `${slot.id} ids are unique`);
    const stars = list.map((i) => i.stars);
    assert.deepEqual(stars, [...stars].sort((a, b) => a - b), `${slot.id} gets fancier as stars rise`);
  }
  assert.equal(TANK_ITEMS.sand[0].stars, 0);
  assert.equal(TANK_ITEMS.bubbler[0].stars, 0);
  assert.ok(TANK_ITEMS.decor.every((i) => i.stars > 0), 'a new tank has no decorations unlocked');
  assert.ok(TANK_ITEMS.plants.every((i) => i.stars > 0), 'a new tank has no plants unlocked');
  assert.ok(tankUnlocked(0, 100).length === TANK_SLOTS.reduce((n, s) => n + TANK_ITEMS[s.id].filter((i) => i.stars > 0).length, 0));
});

test('equipping needs the unlock; decorations and plants may be removed', () => {
  const t = defaultTank();
  assert.equal(equipTank(t, 'decor', 'pirate-ship', 1), t);
  const open = equipTank(t, 'decor', 'rocks', TANK_ITEMS.decor[0].stars);
  assert.equal(open.items.decor, 'rocks');
  assert.equal(equipTank(open, 'decor', null, 0).items.decor, null);
  assert.equal(equipTank(t, 'sand', null, 0), t); // sand cannot be removed
  assert.equal(fitTank({ ...open, touched: true }, { collection: caught(), stars: 0, slots: 3 }).items.decor, null); // locked again after a reset
});

test('every tank item draws, and the tank scene is valid markup', () => {
  for (const slot of TANK_SLOTS) {
    for (const item of TANK_ITEMS[slot.id]) {
      const svg = tankItemSvg(slot.id, item.id);
      assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), `${slot.id}/${item.id}`);
      assert.ok(!/NaN|undefined/.test(svg), `${slot.id}/${item.id} has no NaN`);
    }
  }
  const scene = tankSceneSvg({ decor: 'pirate-ship', plants: 'kelp', bubbler: 'chest', sand: 'gems' });
  assert.ok(!/NaN|undefined/.test(scene));
  assert.ok(scene.includes('<animate'), 'bubbles animate');
  assert.ok(tankSceneSvg(defaultTank().items).includes('<svg'));
});

test('fish swim within the tank and turn around at the walls', () => {
  const rng = createRng(3);
  const minnow = byId.minnow;
  const tank = { ...defaultTank(), fish: { minnow: 1 }, speed: 300 };
  let [fish] = createTankFish(tank, byId, rng);
  const { w } = tankFishBox(minnow, 100);
  let turned = 0;
  let last = fish.dir;
  for (let i = 0; i < 4000; i++) {
    fish = stepTankFish(fish, minnow, { rng, sizePercent: 100, speedPercent: 300, food: [] }, 0.05).fish;
    assert.ok(fish.x >= w / 2 - 1e-6 && fish.x <= TANK_W - w / 2 + 1e-6, 'stays inside the left and right walls');
    assert.ok(fish.y > 0 && fish.y < FLOOR_Y, 'stays in the water');
    if (fish.dir !== last) turned++;
    last = fish.dir;
  }
  assert.ok(turned >= 2, 'it turned around');
});

test('a huge fish still stays inside the tank', () => {
  const rng = createRng(5);
  const trout = byId.trout;
  let fish = createTankFish({ ...defaultTank(), fish: { trout: 1 }, size: 300 }, byId, rng)[0];
  for (let i = 0; i < 400; i++) fish = stepTankFish(fish, trout, { rng, sizePercent: 300, speedPercent: 100, food: [] }, 0.05).fish;
  const { w } = tankFishBox(trout, 300);
  assert.ok(Number.isFinite(fish.x) && Number.isFinite(fish.y));
  assert.ok(fish.x >= w / 2 - 1e-6 || w > TANK_W);
});

test('food sinks, fish swim to it and eat it', () => {
  const rng = createRng(11);
  const minnow = byId.minnow;
  let food = dropFood([], 200, 1);
  assert.equal(food[0].y < 40, true); // it starts at the top
  let fish = [{ uid: 1, speciesId: 'minnow', x: 60, y: 120, dir: -1, targetY: 120, timer: 5, phase: 0 }];
  let ate = false;
  for (let i = 0; i < 1200 && !ate; i++) {
    food = stepFood(food, 0.05);
    const res = stepTank(fish, byId, { rng, sizePercent: 100, speedPercent: 100, food }, 0.05);
    fish = res.fish;
    food = res.food;
    ate = food.length === 0;
  }
  assert.ok(ate, 'the minnow ate it');
  assert.ok(minnow);
});

test('uneaten food settles and then disappears; the pinch size is limited', () => {
  let food = dropFood([], 100, 1);
  for (let i = 0; i < 200; i++) food = stepFood(food, 0.1);
  assert.equal(food.length, 0);
  let many = [];
  for (let i = 0; i < FOOD_MAX + 5; i++) many = dropFood(many, 50 + i, i + 1);
  assert.equal(many.length, FOOD_MAX);
  assert.ok(dropFood([], -50, 1)[0].x >= 0 && dropFood([], 9999, 2)[0].x <= TANK_W);
});

test('the screens render for every tab', () => {
  const tank = fitTank(defaultTank(), { collection: caught('minnow', 'perch'), stars: 5, slots: 4 });
  for (const tab of ['fish', 'collection', ...TANK_SLOTS.map((s) => s.id)]) {
    const html = aquariumPanelHtml({ tab, tank, collection: caught('minnow', 'perch'), roster, stars: 5, open: 5, slots: 4 });
    assert.ok(html.includes('tabpanel'), tab);
  }
  assert.ok(aquariumPanelHtml({ tab: 'fish', tank, collection: caught(), roster, stars: 0, open: 0, slots: 3 }).includes('Catch a fish'));
  assert.ok(slotsHtml({ used: 2, progress: slotProgress(4, 0.5) }).includes('2 / 4'));
  assert.ok(slidersHtml(defaultTank()).includes('min="50"') && slidersHtml(defaultTank()).includes('max="300"'));
  const locked = aquariumPanelHtml({ tab: 'decor', tank, collection: caught(), roster, stars: 0, open: 0, slots: 3 });
  assert.ok(locked.includes('aria-disabled="true"'));
});

test('a player keeps their own tank', () => {
  const p = defaultProfile(2);
  assert.deepEqual(p.tank, defaultTank());
  const saved = sanitizeProfile({ ...p, tank: { ...defaultTank(), fish: { minnow: 2 }, size: 200, touched: true } }, 2, ids);
  assert.equal(saved.tank.fish.minnow, 2);
  assert.equal(saved.tank.size, 200);
  assert.deepEqual(sanitizeProfile({}, 1, ids).tank, defaultTank());
});
