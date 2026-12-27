import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  defaultTank, sanitizeTank, tankSlots, slotProgress, fitTank, setFishCount, equipTank, tankUnlocked, pickFoodKind, GROWTH_MAX,
  createTankFish, stepTankFish, stepTank, dropFood, stepFood, tankFishBox, fishInTank, TANK_W, FLOOR_Y, MAX_SLOTS, FOOD_MAX, EAT_SECONDS,
} from '../src/aquarium.js';
import { TANK_ITEMS, TANK_SLOTS } from '../src/tank-items.js';
import { tankSceneSvg, tankItemSvg, aquariumPanelHtml, slotsHtml, sandSvg } from '../src/aquarium-view.js';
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
  const t = sanitizeTank({ fish: { minnow: 2, nope: 5, perch: -1, trout: 1.5 }, items: { decor: 'nope', plants: null, bubbler: 'clam', sand: 'x' } }, ids);
  assert.deepEqual(t.fish, { minnow: 2 });
  assert.equal('size' in t || 'speed' in t, false); // the size and speed dials are gone
  assert.equal(t.items.decor, null);
  assert.equal(t.items.bubbler, 'clam');
  assert.equal(t.items.sand, 'plain');
  assert.deepEqual(sanitizeTank(undefined), defaultTank());
});

test('the tank never stocks itself: the player places the first fish', () => {
  const t = fitTank(defaultTank(), { collection: caught('minnow', 'bluegill', 'perch', 'trout'), stars: 0, slots: 3 });
  assert.equal(fishInTank(t), 0);
  assert.equal(fishInTank(fitTank(setFishCount(defaultTank(), 'minnow', 2, { slots: 3, collection: caught('minnow') }), { collection: caught('minnow'), stars: 0, slots: 3 })), 2);
});

test('choosing fish: only caught species, never more than the slots', () => {
  const rules = { collection: caught('minnow', 'perch'), slots: 3 };
  let t = setFishCount(defaultTank(), 'minnow', 2, rules);
  assert.equal(t.fish.minnow, 2);
  t = setFishCount(t, 'perch', 5, rules);
  assert.equal(t.fish.perch, 1); // only one slot was left
  assert.equal(setFishCount(t, 'trout', 1, rules), t); // never caught
  t = setFishCount(t, 'minnow', 0, rules);
  assert.equal(t.fish.minnow, undefined);
  // Fewer slots trims the tank.
  const fit = fitTank(t, { collection: caught('minnow', 'perch', 'trout'), stars: 0, slots: 3 });
  assert.deepEqual(fit.fish, { perch: 1 });
});

test('tank items: starters are free, the rest unlock with stars, and none of the defaults need stars', () => {
  for (const slot of TANK_SLOTS) {
    const list = TANK_ITEMS[slot.id];
    assert.ok(list.length >= 8, `${slot.id} has plenty of items`);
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
  assert.equal(fitTank(open, { collection: caught(), stars: 0, slots: 3 }).items.decor, null); // locked again after a reset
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
  const tank = { ...defaultTank(), fish: { minnow: 1 } };
  let [fish] = createTankFish(tank, byId, rng);
  const { w } = tankFishBox(minnow);
  let turned = 0;
  let last = fish.dir;
  for (let i = 0; i < 4000; i++) {
    fish = stepTankFish(fish, minnow, { rng, food: [] }, 0.05).fish;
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
  let fish = { ...createTankFish({ ...defaultTank(), fish: { trout: 1 } }, byId, rng)[0], growth: GROWTH_MAX };
  for (let i = 0; i < 400; i++) fish = stepTankFish(fish, trout, { rng, food: [] }, 0.05).fish;
  const { w } = tankFishBox(trout, GROWTH_MAX);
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
    const res = stepTank(fish, byId, { rng, food }, 0.05);
    fish = res.fish;
    food = res.food;
    ate = food.length === 0;
  }
  assert.ok(ate, 'the minnow ate it');
  assert.ok(Math.abs(fish[0].growth - 1.1) < 1e-9, 'and grew by 10%');
  assert.ok(minnow);
});

/** Run a fish for `seconds`, calling `watch` after every step. */
function run(fish, species, rng, seconds, watch) {
  for (let t = 0; t < seconds; t += 0.05) {
    fish = stepTankFish(fish, species, { rng, food: [] }, 0.05).fish;
    watch(fish, t);
  }
  return fish;
}
const hungry = (extra = {}) => ({ uid: 1, speciesId: 'minnow', x: 200, y: 100, dir: 1, targetY: 100, timer: 9, phase: 0, growth: 1, meal: null, mealTimer: 0, boost: 0, vx: 0, vy: 0, ...extra });

/** Step a fish over food until the meal is over (it stops for EAT_SECONDS first). */
function dine(fish, species, ctx) {
  const start = stepTankFish(fish, species, ctx, 0.05);
  assert.notEqual(start.started, null, 'a meal began');
  return stepTankFish(start.fish, species, { ...ctx, food: ctx.food.map((p) => ({ ...p, eating: true })) }, EAT_SECONDS + 0.01);
}

test('a fish stops for one piece of food at a time; the food shakes meanwhile', () => {
  const rng = createRng(5);
  const minnow = byId.minnow;
  const w = tankFishBox(minnow).w;
  const food = [{ id: 1, kind: 'food', x: 200 + w * 0.4, y: 100 }, { id: 2, kind: 'food', x: 200 + w * 0.4, y: 101 }];
  const first = stepTank([hungry()], { minnow }, { rng, food }, 0.05);
  assert.equal(first.food.length, 2, 'the piece is still there');
  assert.equal(first.food.filter((p) => p.eating).length, 1, 'only one is being eaten');
  const fish = first.fish[0];
  const again = stepTank(first.fish, { minnow }, { rng, food: first.food }, 0.3);
  assert.equal(again.fish[0].x, fish.x, 'the fish holds still');
  assert.equal(again.food.filter((p) => p.eating).length, 1, 'no second piece yet');
  const done = stepTank(again.fish, { minnow }, { rng, food: again.food }, 0.4);
  assert.ok(done.fish[0].growth > 1, 'it grew once the meal was over');
  assert.equal(done.food.length, 1);
  assert.equal(stepFood([{ id: 3, y: 50, eating: true, age: 0, seed: 0 }], 1)[0].y, 50, 'food being eaten does not move');
});

test('after fish food a fish just keeps swimming (no dive to the bottom)', () => {
  const rng = createRng(21);
  const minnow = byId.minnow;
  const food = [{ id: 1, kind: 'food', x: 200 + tankFishBox(minnow).w * 0.4, y: 100 }];
  let fish = dine(hungry(), minnow, { rng, food }).fish;
  assert.ok(fish.growth > 1);
  assert.equal(fish.meal ?? null, null);
  const y0 = fish.y;
  let lowest = y0;
  fish = run(fish, minnow, rng, 4, (f) => { lowest = Math.max(lowest, f.y); });
  assert.ok(lowest < y0 + 40, 'it did not head for the bottom');
});

test('fish are keen and have a generous mouth: food a little way off is eaten, and they dash to it', () => {
  const rng = createRng(30);
  const minnow = byId.minnow;
  const { w } = tankFishBox(minnow);
  // Food ahead and a little below the mouth is eaten at once.
  const near = [{ id: 1, kind: 'food', x: 200 + w * 0.5 + 12, y: 112 }];
  assert.equal(stepTankFish(hungry(), minnow, { rng, food: near }, 0.05).started, 1);
  // Far food: the fish covers more than three times its cruising distance.
  const far = [{ id: 2, kind: 'food', x: 330, y: 100 }];
  const moved = stepTankFish(hungry(), minnow, { rng, food: far }, 1).fish.x - 200;
  assert.ok(moved > minnow.swim.speed * 0.45 * 2.5, `dashed ${moved}`);
});

test('fish food keeps making a fish grow, up to a limit', () => {
  const rng = createRng(2);
  const minnow = byId.minnow;
  let fish = hungry({ growth: GROWTH_MAX * 0.95 });
  const food = [{ id: 1, kind: 'food', x: 200 + tankFishBox(minnow, fish.growth).w * 0.4, y: 100 }];
  fish = dine(fish, minnow, { rng, food }).fish;
  assert.equal(fish.growth, GROWTH_MAX);
});

test('coffee: twelve times faster for five seconds, bouncing off every wall', () => {
  const rng = createRng(8);
  const minnow = byId.minnow;
  const food = [{ id: 1, kind: 'coffee', x: 200 + tankFishBox(minnow).w * 0.4, y: 100 }];
  let fish = dine(hungry(), minnow, { rng, food }).fish;
  assert.ok(fish.boost > 4.9, 'boosted for five seconds');
  assert.equal(fish.growth, 1, 'coffee does not make it grow');
  const base = minnow.swim.speed * 0.45;
  assert.ok(Math.hypot(fish.vx, fish.vy) > base * 11.5, 'about twelve times faster');
  const { w, h } = tankFishBox(minnow);
  let flips = 0;
  let wasLeft = Math.sign(fish.vx);
  let hitTopOrBottom = false;
  let boostedFor = 0;
  fish = run(fish, minnow, rng, 5.2, (f) => {
    assert.ok(f.x >= w / 2 - 1e-6 && f.x <= TANK_W - w / 2 + 1e-6, 'never leaves the tank sideways');
    assert.ok(f.y >= 0 && f.y <= FLOOR_Y, 'never leaves the water');
    if (Math.sign(f.vx) !== wasLeft) flips++;
    wasLeft = Math.sign(f.vx);
    if (f.y <= 10 + h / 2 + 4.5 || f.y >= FLOOR_Y - h / 2 - 2.5) hitTopOrBottom = true;
    if (f.boost > 0) boostedFor += 0.05;
  });
  assert.ok(flips >= 2, 'it bounced off the side walls');
  assert.ok(hitTopOrBottom, 'and the top or bottom');
  assert.ok(boostedFor > 4.5 && boostedFor < 5.3);
  assert.equal(fish.boost, 0, 'back to normal after five seconds');
});

test('fifteen drops in a hundred are coffee', () => {
  assert.equal(pickFoodKind(() => 0.14), 'coffee');
  assert.equal(pickFoodKind(() => 0.16), 'food');
  const rng = createRng(1);
  let coffee = 0;
  for (let i = 0; i < 5000; i++) if (pickFoodKind(rng) === 'coffee') coffee++;
  assert.ok(coffee > 650 && coffee < 850, `about 15% (${coffee})`);
  assert.equal(dropFood([], 10, 1, 'coffee')[0].kind, 'coffee');
});

test('sand is chunky rocks that cover the whole floor', () => {
  for (const item of TANK_ITEMS.sand) {
    const svg = sandSvg(item);
    assert.ok((svg.match(/stroke="#1b2a35" stroke-width="1.8"/g) ?? []).length >= 45, `${item.id} has plenty of rocks`);
    assert.ok(!/NaN|undefined/.test(svg));
    const widths = [...svg.matchAll(/<ellipse[^>]*rx="([\d.]+)" ry="[^"]*" fill="[^"]*" stroke/g)].map((m) => Number(m[1]));
    assert.ok(Math.min(...widths) >= 10, `${item.id} rocks are big`);
  }
});

test('food that sits on the bottom for two seconds goes back to the top; the pinch size is limited', () => {
  let food = dropFood([], 100, 1);
  let sat = 0;
  let respawned = false;
  for (let i = 0; i < 400 && !respawned; i++) {
    const before = food[0];
    food = stepFood(food, 0.05);
    if (before.settled) sat += 0.05;
    if (before.settled && !food[0].settled) respawned = true;
  }
  assert.ok(respawned, 'it respawned');
  assert.ok(sat >= 1.9 && sat <= 2.2, `after about two seconds (${sat})`);
  assert.ok(food[0].y < 30 && food.length === 1, 'back at the top, same piece');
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
  const locked = aquariumPanelHtml({ tab: 'decor', tank, collection: caught(), roster, stars: 0, open: 0, slots: 3 });
  assert.ok(locked.includes('aria-disabled="true"'));
});

test('a player keeps their own tank', () => {
  const p = defaultProfile(2);
  assert.deepEqual(p.tank, defaultTank());
  const saved = sanitizeProfile({ ...p, tank: { ...defaultTank(), fish: { minnow: 2 } } }, 2, ids);
  assert.equal(saved.tank.fish.minnow, 2);
  assert.deepEqual(sanitizeProfile({}, 1, ids).tank, defaultTank());
});

test('tank frames: black glass is the free default, and four exotic ones wait at high star levels', async () => {
  const { FRAMES, frameLayout, frameSvg } = await import('../src/tank-frames.js');
  assert.equal(defaultTank().items.frame, 'bezel');
  assert.equal(FRAMES[0].id, 'bezel');
  assert.equal(FRAMES[0].stars, 0);
  assert.equal(FRAMES.length, 8);
  const exotic = ['coral', 'pirate', 'steampunk', 'atlantis'];
  for (const id of exotic) assert.ok(FRAMES.find((f) => f.id === id).stars >= 12, `${id} is a high star level`);
  assert.ok(['smoked', 'hood', 'neon'].every((id) => FRAMES.find((f) => f.id === id).stars < 12));
  for (const f of FRAMES) {
    const lay = frameLayout(f.id);
    assert.ok(Math.abs(lay.width / 100 * lay.W - 400) < 1e-6 && Math.abs(lay.height / 100 * lay.H - 250) < 1e-6, `${f.id} leaves a 400 x 250 window`);
    const svg = frameSvg(f.id, { water: true });
    assert.ok(svg.startsWith('<svg') && !/NaN|undefined/.test(svg), f.id);
  }
  const t = equipTank(defaultTank(), 'frame', 'pirate', 5);
  assert.equal(t.items.frame, 'bezel', 'locked');
  assert.equal(equipTank(defaultTank(), 'frame', 'pirate', 16).items.frame, 'pirate');
  assert.equal(equipTank(defaultTank(), 'frame', null, 99).items.frame, 'bezel', 'a frame cannot be removed');
});

test('fresh food is inedible for two seconds', () => {
  const food = dropFood([], 100, 1);
  assert.equal(food[0].grace, 2);
  const later = stepFood(stepFood(food, 1), 1.2);
  assert.equal(later[0].grace, 0);
});
