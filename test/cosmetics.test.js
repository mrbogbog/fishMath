import { test } from 'node:test';
import assert from 'node:assert/strict';
import roster from '../src/fish.json' with { type: 'json' };
import tuning from '../src/tuning.json' with { type: 'json' };
import { ITEMS, STARTERS } from '../src/cosmetic-items.js';
import { SLOTS, PALETTES, EVERYTHING, defaultLook, sanitizeLook, fitLook, equip, setColor, isUnlocked, findItem, experienceFromCollection, starProgress, starsFromCollection, randomOutfit, newlyUnlocked, nextUnlock } from '../src/cosmetics.js';
import { anglerPicture } from '../src/angler.js';
import { customizeHtml, itemPreviewSvg } from '../src/customize-view.js';
import { sanitizeSettings } from '../src/settings.js';
import { sanitizeProfile, defaultProfile } from '../src/profiles.js';

const PROG = { into: 4, need: 9, fraction: 4 / 9 };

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
  for (const m of markup.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(m[1]), `${label}: missing #${m[1]}`);
}

test('every slot has 15 items, three of them free starters, ids unique', () => {
  assert.deepEqual(SLOTS.map((s) => s.id), ['hair', 'hat', 'coat', 'boots', 'pole']);
  for (const slot of SLOTS) {
    const list = ITEMS[slot.id];
    assert.equal(list.length, 15, slot.id);
    assert.equal(new Set(list.map((i) => i.id)).size, 15, `${slot.id}: unique ids`);
    assert.equal(new Set(list.map((i) => i.name)).size, 15, `${slot.id}: unique names`);
    assert.deepEqual(list.slice(0, STARTERS).map((i) => i.stars), [0, 0, 0], `${slot.id}: three free`);
    for (const item of list.slice(STARTERS)) assert.ok(item.stars > 0, `${slot.id}/${item.id} needs stars`);
    const costs = list.map((i) => i.stars);
    assert.deepEqual(costs, [...costs].sort((a, b) => a - b), `${slot.id}: later items cost more`);
  }
});

test('the starting look wears only free items', () => {
  const look = defaultLook();
  for (const slot of SLOTS) assert.ok(isUnlocked(findItem(slot.id, look.items[slot.id]), 0), slot.id);
});

test('every item draws well-formed art (alone, and in a full outfit)', () => {
  for (const slot of SLOTS) {
    for (const item of ITEMS[slot.id]) {
      const look = equip(defaultLook(), slot.id, item.id, 999);
      assertWellFormed(anglerPicture(look), `${slot.id}/${item.id}`);
    }
  }
  // A few extreme mixes (tall hat with big hair, cape with flippers, ...).
  const wild = ['wizard', 'mohawk', 'super-cape', 'flippers', 'trident'];
  let look = defaultLook();
  [['hat', wild[0]], ['hair', wild[1]], ['coat', wild[2]], ['boots', wild[3]], ['pole', wild[4]]].forEach(([s, id]) => (look = equip(look, s, id, 999)));
  assertWellFormed(anglerPicture(look, { dock: true }), 'wild mix');
});

test('every palette color works and has a unique name', () => {
  for (const [key, list] of Object.entries(PALETTES)) {
    assert.equal(new Set(list.map((c) => c.name)).size, list.length, `${key}: names`);
    assert.equal(new Set(list.map((c) => c.hex)).size, list.length, `${key}: colors`);
    for (const c of list) assertWellFormed(anglerPicture(setColor(defaultLook(), key, c.hex)), `${key} ${c.name}`);
  }
  assert.ok(PALETTES.skin.length >= 6 && PALETTES.hair.length >= 8 && PALETTES.eyes.length >= 6);
});

test('equip only works for unlocked items; the hat can come off', () => {
  const start = defaultLook();
  assert.equal(equip(start, 'hat', 'wizard', 10), start, 'locked: nothing changes');
  assert.equal(equip(start, 'hat', 'wizard', 68).items.hat, 'wizard');
  assert.equal(equip(start, 'hat', 'no-such-hat', 999), start);
  assert.equal(equip(start, 'hat', null, 0).items.hat, null);
  assert.equal(equip(start, 'coat', null, 0), start, 'a coat cannot be taken off');
  assert.equal(equip(start, 'cape', 'x', 999), start, 'unknown slot');
  assert.equal(start.items.hat, 'bucket', 'the original is not changed');
});

test('colors only accept palette values', () => {
  const start = defaultLook();
  assert.equal(setColor(start, 'hair', '#123456'), start);
  assert.equal(setColor(start, 'hair', '#ff7ab8').colors.hair, '#ff7ab8');
  assert.equal(setColor(start, 'shoes', '#ff7ab8'), start);
});

test('saved looks are repaired', () => {
  assert.deepEqual(sanitizeLook(undefined), defaultLook());
  assert.deepEqual(sanitizeLook('junk'), defaultLook());
  const messy = sanitizeLook({ colors: { skin: '#000001', hair: '#ff7ab8' }, items: { hat: null, coat: 'nope', pole: 'trident', hair: 7 } });
  assert.equal(messy.colors.skin, defaultLook().colors.skin);
  assert.equal(messy.colors.hair, '#ff7ab8');
  assert.equal(messy.items.hat, null, 'no hat is allowed');
  assert.equal(messy.items.coat, 'jacket');
  assert.equal(messy.items.pole, 'trident');
  assert.equal(messy.items.hair, 'short');
  assert.equal(sanitizeLook({ items: { coat: null } }).items.coat, 'jacket', 'only the hat is optional');
});

test('fitLook swaps locked items for the starters', () => {
  const rich = equip(equip(defaultLook(), 'hat', 'wizard', 999), 'pole', 'golden', 999);
  assert.equal(fitLook(rich, 999).items.pole, 'golden');
  const poor = fitLook(rich, 5);
  assert.equal(poor.items.hat, 'bucket');
  assert.equal(poor.items.pole, 'wood');
  assert.equal(fitLook(equip(defaultLook(), 'hat', null, 0), 0).items.hat, null, 'no hat stays no hat');
});

test('experience comes from catches by fish size, never from math performance', () => {
  const prog = tuning.progression;
  assert.deepEqual(Object.keys(prog.xpPerSize).sort(), ['large', 'medium', 'small']);
  assert.ok(prog.xpPerSize.small < prog.xpPerSize.medium && prog.xpPerSize.medium < prog.xpPerSize.large);
  // The design: about 7 small catches or 3 large ones (30% more XP per catch than v0.11) make a star.
  assert.equal(prog.xpPerStar / prog.xpPerSize.small, 90 / 13);
  assert.equal(prog.xpPerStar / prog.xpPerSize.large, 90 / 39);
  const small = roster.find((x) => x.sizeClass === 'small');
  const large = roster.find((x) => x.sizeClass === 'large');
  assert.equal(experienceFromCollection({ counts: {} }, roster, prog), 0);
  assert.equal(experienceFromCollection({ counts: { [small.id]: 3, [large.id]: 2 } }, roster, prog), 3 * prog.xpPerSize.small + 2 * prog.xpPerSize.large);
  assert.equal(starsFromCollection({ counts: { [small.id]: 6 } }, roster, prog), 0, '6 small catches is not yet a star');
  assert.equal(starsFromCollection({ counts: { [small.id]: 7 } }, roster, prog), 1);
  assert.equal(starsFromCollection({ counts: { [large.id]: 3 } }, roster, prog), 1);
  assert.equal(starsFromCollection({ counts: { [large.id]: 2 } }, roster, prog), 0);
});

test('star progress reports how far along the next star is', () => {
  const prog = { xpPerStar: 9 };
  assert.deepEqual(starProgress(0, prog), { xp: 0, stars: 0, into: 0, need: 9, fraction: 0 });
  assert.equal(starProgress(13, prog).stars, 1);
  assert.equal(starProgress(13, prog).into, 4);
  assert.ok(Math.abs(starProgress(13, prog).fraction - 4 / 9) < 1e-9);
  assert.equal(starProgress(18, prog).into, 0);
});

test('the surprise button picks only unlocked items and keeps colors', () => {
  const start = equip(defaultLook(), 'hair', 'long', 0);
  const colors = setColor(start, 'hair', '#ff7ab8');
  let seq = 0;
  const rng = () => ((seq += 0.37) % 1);
  for (let i = 0; i < 30; i++) {
    const out = randomOutfit(colors, 12, rng);
    assert.deepEqual(out.colors, colors.colors);
    for (const slot of SLOTS) assert.ok(isUnlocked(findItem(slot.id, out.items[slot.id]), 12), `${slot.id}: ${out.items[slot.id]}`);
  }
  const seen = new Set();
  for (let i = 0; i < 60; i++) seen.add(randomOutfit(defaultLook(), EVERYTHING, Math.random).items.coat);
  assert.ok(seen.size > 5, 'with everything unlocked the choices vary widely');
  assert.deepEqual(randomOutfit(defaultLook(), 0, () => 0.99).items.pole, 'graphite', 'only starters at first');
});

test('unlock helpers', () => {
  const nothing = newlyUnlocked(0, 0);
  assert.deepEqual(nothing, []);
  const found = newlyUnlocked(1, 3);
  assert.ok(found.length >= 1 && found.every((u) => u.item.stars > 1 && u.item.stars <= 3));
  assert.ok(found.every((u, i) => i === 0 || found[i - 1].item.stars <= u.item.stars), 'in star order');
  assert.equal(nextUnlock(0).item.stars, 1);
  assert.equal(nextUnlock(1000), null);
  const everything = Object.values(ITEMS).flat().length;
  assert.equal(newlyUnlocked(0, 1000).length, everything - SLOTS.length * STARTERS);
});

test('the whole collection is reachable in a sensible number of catches', () => {
  const most = Math.max(...Object.values(ITEMS).flat().map((i) => i.stars));
  const prog = tuning.progression;
  const smallCatches = most * (prog.xpPerStar / prog.xpPerSize.small);
  assert.ok(most >= 20 && smallCatches <= 400, `top item needs star ${most} (${smallCatches} small catches at most)`);
});

test('the dress-up screen shows locked, worn and new items', () => {
  const look = defaultLook();
  const html = customizeHtml({ look, stars: 4, seenStars: 0, tab: 'hat', progress: PROG });
  assert.match(html, /aria-selected="true"[^>]*>Hat/);
  assert.match(html, /class="tile on"[^>]*data-item="bucket"/);
  assert.match(html, /class="tile locked"[^>]*data-item="wizard"/);
  assert.match(html, /aria-disabled="true"/);
  assert.match(html, /tile-new/, 'a newly unlocked item is flagged');
  assert.match(html, /data-item=""/, 'a "no hat" tile exists');
  assert.match(html, /4<\/b> stars/);
  assert.match(html, /role="progressbar"[^>]*aria-valuenow="4"/, 'an experience bar');
  assert.match(html, /4 \/ 9 XP/);
  assert.match(html, /data-action="random"/, 'a surprise button');
  assert.ok(!/class="tile locked"[^>]*data-item="bucket"/.test(html));
  const colors = customizeHtml({ look, stars: 0, seenStars: 0, tab: 'colors', progress: PROG });
  assert.equal((colors.match(/class="swatch[ "]/g) ?? []).length, PALETTES.skin.length + PALETTES.hair.length + PALETTES.eyes.length);
  assert.match(colors, /aria-label="Hair: Pink"/);
  for (const slot of SLOTS) assert.match(customizeHtml({ look, stars: 0, seenStars: 0, tab: slot.id, progress: PROG }), /class="tiles"/);
});

test('profiles remember the look and the stars already seen', () => {
  assert.deepEqual(defaultProfile(1).look, defaultLook());
  assert.equal(defaultProfile(1).seenStars, 0);
  const saved = sanitizeProfile({ look: equip(defaultLook(), 'hat', 'pirate', 999), seenStars: 12.7 }, 2);
  assert.equal(saved.look.items.hat, 'pirate');
  assert.equal(saved.seenStars, 12);
  assert.deepEqual(sanitizeProfile({ look: 'junk', seenStars: -3 }, 3).look, defaultLook());
  assert.equal(sanitizeProfile({ seenStars: -3 }, 3).seenStars, 0);
});

test('Unlock all makes everything wearable without changing the star count', () => {
  const html = customizeHtml({ look: defaultLook(), stars: 0, seenStars: 0, tab: 'hat', progress: PROG, unlockAll: true });
  assert.ok(!/class="tile locked"/.test(html), 'nothing is locked');
  assert.match(html, /<b>0<\/b> stars/);
  assert.match(html, /Everything is unlocked/);
  assert.equal(sanitizeSettings({ unlockAll: true }).unlockAll, true);
  assert.equal(sanitizeSettings({ unlockAll: 'yes' }).unlockAll, false);
  assert.equal(sanitizeSettings({}).unlockAll, false, 'off by default');
  assert.equal(sanitizeSettings({ seenStarTip: true }).seenStarTip, true);
});

test('unlock previews show the item', () => {
  const svg = itemPreviewSvg(defaultLook(), 'hat', 'wizard');
  assertWellFormed(svg, 'preview');
  assert.match(svg, /aria-label="Wizard hat"/);
  assertWellFormed(itemPreviewSvg(defaultLook(), 'hair', 'mohawk'), 'hair preview');
});
