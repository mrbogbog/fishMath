import { test } from 'node:test';
import assert from 'node:assert/strict';
import roster from '../src/fish.json' with { type: 'json' };
import presets from '../src/presets.js';
import { DEFAULT_SETTINGS, sanitizeSettings, generatorSettings, shouldSuggestBreak, LEVELS, BREAK_OPTIONS } from '../src/settings.js';
import { emptyCollection, sanitizeCollection, recordCatch, isNewSpecies, markAllSeen, totalCaught, collectionEntries } from '../src/collection.js';
import { createStore, STORAGE_KEY, STORAGE_VERSION, LEGACY_KEY } from '../src/storage.js';
import { freshProfiles, updateProfile, sanitizeName, NAME_MAX, emptyStats, sanitizeStats, recordAnswer, addPlayTime, opSummary, topMissed, parentChallenge } from '../src/profiles.js';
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

const LEGACY = (settings, collection) => JSON.stringify({ version: 1, settings, collection });

test('with nothing saved, load gives three default profiles', () => {
  const state = createStore(fakeStorage()).load();
  assert.equal(state.activeId, 1);
  assert.equal(state.profiles.length, 3);
  assert.deepEqual(state.profiles.map((p) => p.name), ['Player 1', 'Player 2', 'Player 3']);
  assert.deepEqual(state.profiles[0].settings, DEFAULT_SETTINGS);
  assert.deepEqual(state.profiles[0].collection, emptyCollection());
});

test('what is saved is what comes back, per profile', () => {
  const storage = fakeStorage();
  const store = createStore(storage, { validSpeciesIds: ids });
  const state = freshProfiles();
  state.activeId = 2;
  state.profiles[1] = { ...state.profiles[1], name: 'Maya', settings: sanitizeSettings({ level: 'medium', operations: ['mul', 'div'], choices: 3, relaxed: true }), collection: recordCatch(recordCatch(emptyCollection(), 'bass'), 'bass') };
  state.profiles[2] = { ...state.profiles[2], stats: recordAnswer(emptyStats(), 'add', '3 + 4', false) };
  assert.equal(store.save(state), true);
  assert.ok(STORAGE_KEY in storage.data);
  assert.deepEqual(createStore(storage, { validSpeciesIds: ids }).load(), state);
});

test('profiles keep their collections apart', () => {
  const state = freshProfiles();
  const next = updateProfile(state, 2, { collection: recordCatch(emptyCollection(), 'koi') });
  assert.deepEqual(next.profiles[0].collection, emptyCollection());
  assert.equal(next.profiles[1].collection.counts.koi, 1);
  assert.deepEqual(next.profiles[2].collection, emptyCollection());
});

test('the old single-player save becomes profile 1 and is left in place', () => {
  const collection = recordCatch(emptyCollection(), 'bass');
  const storage = fakeStorage({ [LEGACY_KEY]: LEGACY({ level: 'hard', operations: ['mul'] }, collection) });
  const state = createStore(storage, { validSpeciesIds: ids }).load();
  assert.equal(state.profiles[0].settings.level, 'hard');
  assert.deepEqual(state.profiles[0].collection, collection);
  assert.equal(state.profiles[0].name, 'Player 1');
  assert.deepEqual(state.profiles[1].collection, emptyCollection());
  assert.ok(LEGACY_KEY in storage.data, 'old save untouched');
});

test('a profiles save wins over the old save', () => {
  const storage = fakeStorage({ [LEGACY_KEY]: LEGACY({ level: 'hard' }, emptyCollection()) });
  const store = createStore(storage);
  store.save(freshProfiles());
  assert.equal(store.load().profiles[0].settings.level, DEFAULT_SETTINGS.level);
});

test('corrupt, wrong-version, or hostile saved data falls back to fresh profiles instead of crashing', () => {
  for (const text of ['not json', '{', 'null', '42', JSON.stringify({ version: 999, profiles: [] }), JSON.stringify({ profiles: [] })]) {
    const state = createStore(fakeStorage({ [STORAGE_KEY]: text })).load();
    assert.deepEqual(state, freshProfiles(), text);
  }
});

test('valid version with damaged fields is repaired field by field', () => {
  const text = JSON.stringify({
    version: STORAGE_VERSION,
    activeId: 9,
    profiles: [{ name: '  <b>Sam</b>  ', settings: { level: 'hard', choices: 99 }, collection: { counts: { bass: 2, ghost: 5 }, unseen: [] }, stats: { playSeconds: -5, answers: { add: { right: 'x', wrong: 3 } }, missed: { '3 + 4': 2, junk: -1 } } }, 'garbage'],
  });
  const state = createStore(fakeStorage({ [STORAGE_KEY]: text }), { validSpeciesIds: ids }).load();
  assert.equal(state.activeId, 1);
  assert.equal(state.profiles.length, 3);
  const p = state.profiles[0];
  assert.equal(p.name, 'bSam/b');
  assert.equal(p.settings.level, 'hard');
  assert.equal(p.settings.choices, 'auto');
  assert.deepEqual(p.collection.counts, { bass: 2 });
  assert.deepEqual([p.stats.playSeconds, p.stats.answers.add], [0, { right: 0, wrong: 3 }]);
  assert.deepEqual(p.stats.missed, { '3 + 4': 2 });
  assert.equal(state.profiles[1].name, 'Player 2');
});

test('blocked, missing, or full storage never throws', () => {
  const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); }, removeItem: () => { throw new Error('blocked'); } };
  const store = createStore(throwing);
  assert.deepEqual(store.load(), freshProfiles());
  assert.equal(store.save(freshProfiles()), false);
  assert.doesNotThrow(() => store.clear());
  const none = createStore(null);
  assert.deepEqual(none.load(), freshProfiles());
  assert.equal(none.save(freshProfiles()), false);
});

test('clear forgets both saves', () => {
  const storage = fakeStorage({ [LEGACY_KEY]: LEGACY({ level: 'hard' }, emptyCollection()) });
  const store = createStore(storage);
  store.save(updateProfile(freshProfiles(), 1, { collection: recordCatch(emptyCollection(), 'bass') }));
  store.clear();
  assert.deepEqual(store.load(), freshProfiles());
});

// --- profiles ---

test('names are cleaned and limited', () => {
  assert.equal(sanitizeName('  Ava   Rose  ', 'x'), 'Ava Rose');
  assert.equal(sanitizeName('', 'Player 2'), 'Player 2');
  assert.equal(sanitizeName(42, 'Player 2'), 'Player 2');
  assert.equal(sanitizeName('A'.repeat(40), 'x').length, NAME_MAX);
  assert.ok(!/[<>&"]/.test(sanitizeName('<img src=x onerror="a&b">', 'x')));
});

test('answers are counted per operation and missed questions are remembered', () => {
  let s = emptyStats();
  s = recordAnswer(s, 'mul', '7 \u00d7 8', false);
  s = recordAnswer(s, 'mul', '7 \u00d7 8', false);
  s = recordAnswer(s, 'mul', '2 \u00d7 3', true);
  s = recordAnswer(s, 'add', '1 + 2', false);
  assert.deepEqual(s.answers.mul, { right: 1, wrong: 2 });
  assert.deepEqual(topMissed(s, 1), [{ text: '7 \u00d7 8', times: 2 }]);
  const mul = opSummary(s).find((o) => o.op === 'mul');
  assert.equal(mul.percent, 33);
  assert.equal(opSummary(s).find((o) => o.op === 'div').percent, null);
  assert.equal(recordAnswer(s, 'bogus', 'x', false), s);
  assert.equal(addPlayTime(s, 12.5).playSeconds, 12.5);
});

test('the missed-question list stays small', () => {
  let s = emptyStats();
  for (let i = 0; i < 200; i++) s = recordAnswer(s, 'add', `${i} + 1`, false);
  assert.ok(Object.keys(s.missed).length <= 41);
  assert.ok(Object.keys(sanitizeStats(s).missed).length <= 40);
});

test('the parent question is hard for small children and always has an answer', () => {
  const rng = createRng(3);
  for (let i = 0; i < 100; i++) {
    const q = parentChallenge(rng);
    const [a, b] = q.text.split(' \u00d7 ').map(Number);
    assert.equal(q.answer, a * b);
    assert.ok(q.answer >= 66);
  }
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

// --- progress view ---

import { statsHtml, minutesText } from '../src/stats-view.js';

test('the parents view is well formed, empty or full', () => {
  assert.match(statsHtml(emptyStats()), /Nothing yet/);
  let s = addPlayTime(emptyStats(), 125);
  s = recordAnswer(recordAnswer(s, 'mul', '7 \u00d7 8', false), 'mul', '2 \u00d7 3', true);
  const html = statsHtml(s);
  assert.ok(!/NaN|undefined|Infinity/.test(html));
  assert.match(html, /Multiplying/);
  assert.match(html, /50%/);
  assert.match(html, /7 \u00d7 8/);
  assert.doesNotMatch(html, /Adding/, 'skills with no answers are left out');
  assert.equal(minutesText(10), 'less than a minute');
  assert.equal(minutesText(125), '2 minutes');
  assert.equal(minutesText(3900), '1 h 5 min');
});
