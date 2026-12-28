import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { questionSpeechPlan, rankVoices, createSpeaker } from '../src/speech.js';
import { createGenerator } from '../src/questions.js';
import { createRng } from '../src/rng.js';
import { GRADES, gradeSettings, findGrade } from '../src/grades.js';
import { sanitizeSettings, DEFAULT_SETTINGS } from '../src/settings.js';
import { defaultProfile, sanitizeProfile } from '../src/profiles.js';
import presets from '../src/presets.js';

const question = (ops = ['add']) => createGenerator({ level: 'beginner', operations: ops }, createRng(4)).next();

test('questions know their parts, shown and spoken', () => {
  const q = createGenerator({ level: 'easy', operations: ['div'] }, createRng(2)).next();
  assert.equal(q.parts.length, 3);
  assert.equal(q.parts[1].spoken, 'divided by');
  assert.equal(q.parts.map((p) => p.text).join(' '), q.text);
  assert.equal(q.parts.map((p) => p.spoken).join(' '), q.spokenText);
});

test('the speech plan says where every piece is spoken, so it can be highlighted', () => {
  const q = question();
  const { text, ranges } = questionSpeechPlan(q);
  const slice = (id) => { const r = ranges.find((x) => x.id === id); return text.slice(r.start, r.end); };
  assert.equal(slice('q0'), String(q.a));
  assert.equal(slice('q1'), q.parts[1].spoken);
  assert.equal(slice('q2'), String(q.b));
  q.choices.forEach((c, i) => assert.equal(slice(`c${i}`), String(c)));
  assert.ok(text.startsWith('What is ') && text.endsWith('?'));
});

test('highlighting follows the voice word by word, and clears at the end', () => {
  const seen = [];
  const handlers = {};
  const synth = { speak: (u) => Object.assign(handlers, { u }), cancel() {}, getVoices: () => [] };
  const speaker = createSpeaker({ synth, makeUtterance: (t) => ({ text: t }) });
  const { text, ranges } = questionSpeechPlan(question());
  speaker.speak(text, { ranges, onRange: (id) => seen.push(id) });
  handlers.u.onboundary({ charIndex: ranges[0].start });
  handlers.u.onboundary({ charIndex: ranges[1].start });
  handlers.u.onboundary({ charIndex: ranges[0].end + 50 }); // between pieces
  handlers.u.onend();
  assert.deepEqual(seen, ['q0', 'q1', null]);
});

test('when a voice sends no word events the highlight is estimated, and cancel clears it', () => {
  const seen = [];
  const timers = [];
  const synth = { speak: () => {}, cancel() {}, getVoices: () => [] };
  let utterance;
  const speaker = createSpeaker({ synth, makeUtterance: (t) => (utterance = { text: t }), schedule: (fn, ms) => timers.push({ fn, ms }) - 1, unschedule: () => {} });
  const { text, ranges } = questionSpeechPlan(question());
  speaker.speak(text, { ranges, onRange: (id) => seen.push(id) });
  utterance.onstart();
  timers[0].fn(); // the wait for word events is over
  assert.ok(timers.length > 2, 'pieces were scheduled');
  timers.find((t, i) => i > 0 && t.ms >= 0).fn();
  assert.equal(seen.length, 1);
  speaker.cancel();
  assert.equal(seen.at(-1), null);
});

test('the best natural voice is chosen first, and only English voices are offered', () => {
  const voices = [
    { name: 'Compact Voice', lang: 'en-US', localService: true },
    { name: 'Amelie', lang: 'fr-FR', localService: true },
    { name: 'Samantha', lang: 'en-US', localService: true },
    { name: 'Microsoft Aria Online (Natural)', lang: 'en-US', localService: false },
    { name: 'Daniel', lang: 'en-GB', localService: true },
  ];
  const ranked = rankVoices(voices, 'en-US').map((v) => v.name);
  assert.equal(ranked[0], 'Microsoft Aria Online (Natural)');
  assert.ok(ranked.indexOf('Samantha') < ranked.indexOf('Daniel'));
  assert.ok(!ranked.includes('Amelie'));
  assert.equal(ranked.at(-1), 'Compact Voice');
});

test('a chosen voice is used, and an unknown one falls back to the best', () => {
  const voices = [{ name: 'A', lang: 'en-US', localService: true }, { name: 'Samantha', lang: 'en-US', localService: true }];
  let spoken;
  const synth = { speak: (u) => (spoken = u), cancel() {}, getVoices: () => voices };
  const speaker = createSpeaker({ synth, makeUtterance: (t) => ({ text: t }) });
  speaker.speak('hi');
  assert.equal(spoken.voice.name, 'Samantha');
  speaker.setVoice('A');
  speaker.speak('hi');
  assert.equal(spoken.voice.name, 'A');
  speaker.setVoice('Nobody');
  speaker.speak('hi');
  assert.equal(spoken.voice.name, 'Samantha');
});

test('every grade maps to a real math level, and grades only ever add operations as they rise', () => {
  assert.equal(GRADES.length, 7);
  let last = 0;
  for (const g of GRADES) {
    assert.ok(presets[g.level], `${g.label} has a level`);
    assert.ok(g.operations.length >= last, 'more operations at higher grades');
    last = g.operations.length;
  }
  assert.deepEqual(gradeSettings(0), { level: 'beginner', operations: ['add', 'sub'] });
  assert.equal(gradeSettings(99), null);
  assert.equal(findGrade(6).short, '6+');
});

test('the grade is saved per player and junk is ignored', () => {
  assert.equal(defaultProfile(1).grade, null);
  assert.equal(sanitizeProfile({ grade: 3 }, 1).grade, 3);
  assert.equal(sanitizeProfile({ grade: 0 }, 1).grade, 0);
  assert.equal(sanitizeProfile({ grade: 9 }, 1).grade, null);
  assert.equal(sanitizeProfile({ grade: 'x' }, 1).grade, null);
});

test('new settings: the feeding hint flag and the voice name', () => {
  assert.equal(DEFAULT_SETTINGS.seenFeedTip, false);
  assert.equal(sanitizeSettings({ seenFeedTip: true }).seenFeedTip, true);
  assert.equal(sanitizeSettings({ voice: 'Samantha' }).voice, 'Samantha');
  assert.equal(sanitizeSettings({ voice: 5 }).voice, '');
  assert.equal(sanitizeSettings({ voice: '<b>x</b>' }).voice.includes('<'), false);
});

test('the version shown on the menu matches package.json', async () => {
  const { VERSION } = await import('../src/version.js');
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
  assert.equal(VERSION, pkg.version);
});
