import { test } from 'node:test';
import assert from 'node:assert/strict';
import roster from '../src/fish.json' with { type: 'json' };
import presets from '../src/presets.js';
import { DEFAULT_SETTINGS, sanitizeSettings, generatorSettings, shouldSuggestBreak, LEVELS, BREAK_OPTIONS } from '../src/settings.js';
import { emptyCollection, sanitizeCollection, recordCatch, isNewSpecies, markAllSeen, totalCaught, collectionEntries } from '../src/collection.js';
import { createStore, STORAGE_KEY, STORAGE_VERSION } from '../src/storage.js';
import { collectionHtml } from '../src/collection-view.js';
import { createGenerator } from '../src/questions.js';
import { createRng } from '../src/rng.js';

const ids = roster.map((s) => s.id);

// A tiny localStorage stand-in.
function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => void (data[k] = String(v)),
    removeItem: (k) => void delete data[k],
  };
}

// --- settings ---

test('default settings are valid and survive sanitizing unchanged', () => {
  assert.deepEqual(sanitizeSettings(DEFAULT_SETTINGS), DEFAULT_SETTINGS);
});

test('sanitizing fixes anything invalid, field by field', () => {
  const s = sanitizeSettings({ level: 'impossible', operations: ['pow'], choices: 7, relaxed: 'yes', assist: 1, breakMinutes: 3 });
  assert.deepEqual(s, DEFAULT_SETTINGS);
  const partly = sanitizeSettings({ level: 'hard', operations: ['div', 'mul', 'bogus'], choices: 4, relaxed: true, breakMinutes: 0 });
  assert.equal(partly.level, 'hard');
  assert.deepEqual(partly.operations, ['mul', 'div'], 'canonical order, unknown removed');
  assert.equal(partly.choices, 4);
  assert.equal(partly.relaxed, true);
  assert.equal(partly.breakMinutes, 0);
  assert.equal(partly.assist, false);
});

test('garbage input gives defaults', () => {
  for (const junk of [null, undefined, 5, 'x', [], { operations: 'add' }]) assert.deepEqual(sanitizeSettings(junk), DEFAULT_SETTINGS);
});

test('there is always at least one operation', () => {
  assert.ok(sanitizeSettings({ operations: [] }).operations.length >= 1);
});

test('every level and break option offered in the UI is valid', () => {
  for (const level of LEVELS) assert.equal(sanitizeSettings({ level }).level, level);
  for (const m of BREAK_OPTIONS) assert.equal(sanitizeSettings({ breakMinutes: m }).breakMinutes, m);
  assert.deepEqual(LEVELS, Object.keys(presets));
});

test('every level has a label and a description for the settings screen', () => {
  for (const level of LEVELS) {
    assert.ok(presets[level].label && presets[level].description, level);
  }
});

test('settings produce a working question generator for every level and choice mode', () => {
  for (const level of LEVELS) {
    for (const choices of ['auto', 3, 4]) {
      const gen = createGenerator(generatorSettings(sanitizeSettings({ level, choices, operations: ['add', 'sub', 'mul', 'div'] })), createRng(1));
      const q = gen.next();
      assert.equal(q.choices.length, choices === 'auto' ? presets[level].choices : choices);
    }
  }
});

test('the break suggestion waits for the time, respects "never", and never interrupts a fight', () => {
  const base = { playSeconds: 601, breakMinutes: 10, busy: false };
  assert.equal(shouldSuggestBreak(base), true);
  assert.equal(shouldSuggestBreak({ ...base, playSeconds: 599 }), false);
  assert.equal(shouldSuggestBreak({ ...base, breakMinutes: 0 }), false);
  assert.equal(shouldSuggestBreak({ ...base, busy: true }), false);
});

// --- collection ---

test('an empty collection has nothing', () => {
  const c = emptyCollection();
  assert.equal(totalCaught(c), 0);
  assert.equal(isNewSpecies(c, 'trout'), true);
});

test('recording a catch counts it and flags a first catch as unseen, once', () => {
  let c = recordCatch(emptyCollection(), 'trout');
  assert.deepEqual(c, { counts: { trout: 1 }, unseen: ['trout'] });
  c = recordCatch(c, 'trout');
  assert.deepEqual(c, { counts: { trout: 2 }, unseen: ['trout'] });
  c = recordCatch(c, 'koi');
  assert.deepEqual(c.unseen, ['trout', 'koi']);
  assert.equal(totalCaught(c), 3);
  assert.equal(isNewSpecies(c, 'trout'), false);
});

test('viewing the collection clears the NEW flags but keeps the counts', () => {
  const c = markAllSeen(recordCatch(emptyCollection(), 'bass'));
  assert.deepEqual(c, { counts: { bass: 1 }, unseen: [] });
  assert.equal(markAllSeen(c), c, 'no change returns the same object');
});

test('collection functions never mutate their input', () => {
  const c = recordCatch(emptyCollection(), 'bass');
  const snap = structuredClone(c);
  recordCatch(c, 'bass');
  recordCatch(c, 'pike');
  markAllSeen(c);
  assert.deepEqual(c, snap);
});

test('sanitizing a collection drops junk and unknown species', () => {
  const raw = { counts: { trout: 3, ghost: 2, perch: -1, koi: 1.5, pike: 'x' }, unseen: ['trout', 'trout', 'ghost', 'pike', 7] };
  assert.deepEqual(sanitizeCollection(raw, ids), { counts: { trout: 3 }, unseen: ['trout'] });
  assert.deepEqual(sanitizeCollection(null, ids), emptyCollection());
  assert.deepEqual(sanitizeCollection({ counts: 5, unseen: 'a' }, ids), emptyCollection());
});

test('entries list every species, smallest first, with discovery state', () => {
  const c = recordCatch(recordCatch(emptyCollection(), 'koi'), 'minnow');
  const entries = collectionEntries(c, roster);
  assert.equal(entries.length, roster.length);
  assert.deepEqual(entries.map((e) => e.species.size), [...entries.map((e) => e.species.size)].sort((a, b) => a - b));
  const koi = entries.find((e) => e.species.id === 'koi');
  assert.deepEqual([koi.discovered, koi.count, koi.unseen], [true, 1, true]);
  assert.equal(entries.find((e) => e.species.id === 'pike').discovered, false);
});

// --- storage ---

test('with nothing saved, load gives defaults', () => {
  const state = createStore(fakeStorage()).load();
  assert.deepEqual(state.settings, DEFAULT_SETTINGS);
  assert.deepEqual(state.collection, emptyCollection());
});

test('what is saved is what comes back', () => {
  const storage = fakeStorage();
  const store = createStore(storage, { validSpeciesIds: ids });
  const settings = sanitizeSettings({ level: 'medium', operations: ['mul', 'div'], choices: 3, relaxed: true, assist: true, breakMinutes: 5 });
  const collection = recordCatch(recordCatch(emptyCollection(), 'bass'), 'bass');
  assert.equal(store.save({ settings, collection }), true);
  assert.ok(STORAGE_KEY in storage.data);
  const back = createStore(storage, { validSpeciesIds: ids }).load();
  assert.deepEqual(back, { settings, collection });
});

test('corrupt, wrong-version, or hostile saved data falls back to defaults instead of crashing', () => {
  for (const text of ['not json', '{', 'null', '42', JSON.stringify({ version: 999, settings: { level: 'hard' } }), JSON.stringify({ settings: { level: 'hard' } })]) {
    const state = createStore(fakeStorage({ [STORAGE_KEY]: text })).load();
    assert.deepEqual(state.settings, DEFAULT_SETTINGS, text);
    assert.deepEqual(state.collection, emptyCollection(), text);
  }
});

test('valid version with damaged fields is repaired field by field', () => {
  const text = JSON.stringify({ version: STORAGE_VERSION, settings: { level: 'hard', choices: 99 }, collection: { counts: { bass: 2, ghost: 5 }, unseen: [] } });
  const state = createStore(fakeStorage({ [STORAGE_KEY]: text }), { validSpeciesIds: ids }).load();
  assert.equal(state.settings.level, 'hard');
  assert.equal(state.settings.choices, 'auto');
  assert.deepEqual(state.collection.counts, { bass: 2 });
});

test('blocked, missing, or full storage never throws', () => {
  const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); }, removeItem: () => { throw new Error('blocked'); } };
  const store = createStore(throwing);
  assert.deepEqual(store.load().settings, DEFAULT_SETTINGS);
  assert.equal(store.save({ settings: DEFAULT_SETTINGS, collection: emptyCollection() }), false);
  assert.doesNotThrow(() => store.clear());
  const none = createStore(null);
  assert.deepEqual(none.load().settings, DEFAULT_SETTINGS);
  assert.equal(none.save({ settings: DEFAULT_SETTINGS, collection: emptyCollection() }), false);
});

test('clear forgets the save', () => {
  const storage = fakeStorage();
  const store = createStore(storage);
  store.save({ settings: sanitizeSettings({ level: 'hard' }), collection: recordCatch(emptyCollection(), 'bass') });
  store.clear();
  assert.deepEqual(store.load().collection, emptyCollection());
});

// --- collection view ---

function assertWellFormed(markup, label) {
  assert.ok(!/NaN|undefined|Infinity/.test(markup), `${label}: no NaN/undefined/Infinity`);
  const stack = [];
  for (const m of markup.matchAll(/<(\/?)([a-zA-Z0-9]+)([^>]*?)(\/?)>/g)) {
    const [, closing, tag, , selfClosing] = m;
    if (selfClosing || ['br', 'img', 'input'].includes(tag)) continue;
    if (closing) assert.equal(stack.pop(), tag, `${label}: unbalanced </${tag}>`);
    else stack.push(tag);
  }
  assert.deepEqual(stack, [], `${label}: unclosed tags`);
}

test('the collection view is well-formed, shows every species, and keeps undiscovered ones secret', () => {
  const c = recordCatch(recordCatch(emptyCollection(), 'trout'), 'trout');
  const html = collectionHtml(c, roster);
  assertWellFormed(html, 'collection');
  assert.equal((html.match(/class="coll-card/g) ?? []).length, roster.length);
  assert.ok(html.includes('Trout') && html.includes('Caught: 2') && html.includes('NEW'));
  assert.ok(html.includes('found 1 of 8'));
  for (const s of roster.filter((r) => r.id !== 'trout')) {
    assert.ok(!html.includes(s.name), `${s.name} must not be revealed`);
  }
  assert.equal((html.match(/Not caught yet/g) ?? []).length, roster.length - 1);
});

test('an empty collection view shows only silhouettes', () => {
  const html = collectionHtml(emptyCollection(), roster);
  assertWellFormed(html, 'empty collection');
  assert.ok(html.includes('found 0 of 8'));
  assert.ok(!html.includes('NEW'));
  assert.equal((html.match(/class="coll-card unknown/g) ?? []).length, roster.length);
});

test('after the collection is viewed, the NEW badge is gone', () => {
  const c = markAllSeen(recordCatch(emptyCollection(), 'trout'));
  assert.ok(!collectionHtml(c, roster).includes('NEW'));
});

test('fish size setting is clamped and rounded to 5 percent steps', async () => {
  const { sanitizeSettings, DEFAULT_SETTINGS } = await import('../src/settings.js');
  assert.equal(sanitizeSettings({}).fishScale, DEFAULT_SETTINGS.fishScale);
  assert.equal(sanitizeSettings({ fishScaleVersion: 2, fishScale: 9 }).fishScale, 5);
  assert.equal(sanitizeSettings({ fishScaleVersion: 2, fishScale: 4.5 }).fishScale, 4.5);
  assert.equal(sanitizeSettings({ fishScaleVersion: 2, fishScale: 0 }).fishScale, 0.4);
  assert.equal(sanitizeSettings({ fishScaleVersion: 2, fishScale: 0.62 }).fishScale, 0.6);
  assert.equal(sanitizeSettings({ fishScaleVersion: 2, fishScale: 'big' }).fishScale, DEFAULT_SETTINGS.fishScale);
});

test('the fish size default is 60%, and sizes saved before that baseline are reset', async () => {
  const { sanitizeSettings, DEFAULT_SETTINGS } = await import('../src/settings.js');
  assert.equal(DEFAULT_SETTINGS.fishScale, 0.6);
  assert.equal(sanitizeSettings({ fishScale: 0.75 }).fishScale, 0.6);
  assert.equal(sanitizeSettings({ fishScaleVersion: 2, fishScale: 0.75 }).fishScale, 0.75);
});
