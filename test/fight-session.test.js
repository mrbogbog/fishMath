import { test } from 'node:test';
import assert from 'node:assert/strict';
import realTuning from '../src/tuning.json' with { type: 'json' };
const tuning = { ...realTuning, defaults: { ...realTuning.defaults, introSeconds: 0 } };
import roster from '../src/fish.json' with { type: 'json' };
import { createGenerator } from '../src/questions.js';
import { createRng } from '../src/rng.js';
import { createSession, stepSession, chooseAnswer, isLocked, isDraining, isSessionDone } from '../src/fight-session.js';

const species = (id) => roster.find((s) => s.id === id);
function setup({ id = 'bluegill', relaxed = false, level = 'beginner', seed = 1 } = {}) {
  const generator = createGenerator({ level }, createRng(seed));
  return { generator, session: createSession({ species: species(id), tuning, relaxed, generator }) };
}
const wrongIndex = (s) => (s.question.correctIndex === 0 ? 1 : 0);

test('a new session starts mid-fight with a question and no lockouts', () => {
  const { session } = setup();
  assert.equal(session.result, null);
  assert.equal(session.fight.progress, tuning.defaults.startProgress);
  assert.ok(session.question.choices.length >= 3);
  assert.equal(isLocked(session, 0), false);
});

test('a correct answer pulls the fish up, asks a new question, and clears lockouts', () => {
  const { session, generator } = setup();
  const q1 = session.question;
  const s = chooseAnswer(session, q1.correctIndex, generator);
  assert.ok(Math.abs(s.fight.progress - (session.fight.progress + session.params.pullPerCorrect)) < 1e-9);
  assert.notEqual(s.question, q1);
  assert.equal(s.stats.correct, 1);
  assert.equal(s.flash.kind, 'correct');
});

test('a wrong answer costs a little progress, locks only that button, and highlights the correct answer', () => {
  const { session, generator } = setup();
  const bad = wrongIndex(session);
  const s = chooseAnswer(session, bad, generator);
  assert.ok(Math.abs(s.fight.progress - (session.fight.progress - session.params.wrongPenalty)) < 1e-9);
  assert.equal(isLocked(s, bad), true);
  assert.equal(isLocked(s, s.question.correctIndex), false);
  assert.equal(s.question, session.question, 'the same question stays up');
  assert.ok(s.hintRemaining > 0);
  assert.equal(s.stats.wrong, 1);
});

test('mashing a locked button does nothing, including no extra penalty', () => {
  const { session, generator } = setup();
  const bad = wrongIndex(session);
  const once = chooseAnswer(session, bad, generator);
  const twice = chooseAnswer(once, bad, generator);
  assert.equal(twice, once);
});

test('the lockout expires after lockoutSeconds', () => {
  const { session, generator } = setup();
  const bad = wrongIndex(session);
  let s = chooseAnswer(session, bad, generator);
  s = stepSession(s, session.params.lockoutSeconds - 0.1);
  assert.equal(isLocked(s, bad), true);
  s = stepSession(s, 0.2);
  assert.equal(isLocked(s, bad), false);
  // And the button can be used (and penalized) again.
  const again = chooseAnswer(s, bad, generator);
  assert.equal(again.stats.wrong, 2);
});

test('the correct-answer hint and the feedback flash fade', () => {
  const { session, generator } = setup();
  let s = chooseAnswer(session, wrongIndex(session), generator);
  assert.ok(s.hintRemaining > 0 && s.flash);
  s = stepSession(s, tuning.ui.hintSeconds + 0.1);
  assert.equal(s.hintRemaining, 0);
  assert.equal(s.flash, null);
});

test('invalid choices are ignored', () => {
  const { session, generator } = setup();
  assert.equal(chooseAnswer(session, -1, generator), session);
  assert.equal(chooseAnswer(session, 99, generator), session);
});

test('answering quickly and correctly catches the fish, then the result animation plays out', () => {
  let { session, generator } = setup();
  for (let i = 0; i < 10 && !session.result; i++) {
    session = stepSession(session, 2);
    session = chooseAnswer(session, session.question.correctIndex, generator);
  }
  assert.equal(session.result, 'caught');
  assert.equal(session.fight.progress, 1);
  assert.equal(isSessionDone(session), false);
  session = stepSession(session, tuning.ui.resultSeconds / 2);
  assert.equal(isSessionDone(session), false);
  session = stepSession(session, tuning.ui.resultSeconds);
  assert.equal(isSessionDone(session), true);
  // Nothing more can happen.
  assert.equal(chooseAnswer(session, 0, generator), session);
});

test('doing nothing lets the fish pull away: grace first, then draining, then an escape', () => {
  let { session } = setup();
  session = stepSession(session, session.params.graceSeconds - 0.1);
  assert.equal(isDraining(session), false);
  assert.equal(session.fight.progress, tuning.defaults.startProgress);
  session = stepSession(session, 0.2);
  assert.equal(isDraining(session), true);
  for (let i = 0; i < 100 && !session.result; i++) session = stepSession(session, 1);
  assert.equal(session.result, 'escaped');
  assert.equal(isDraining(session), false);
});

test('wrong answers can end a fight as an escape, softly (no negative progress)', () => {
  let { session, generator } = setup();
  // Wear progress down with wrong answers only.
  for (let i = 0; i < 20 && !session.result; i++) {
    session = stepSession(session, 1.1); // let lockouts expire
    session = chooseAnswer(session, wrongIndex(session), generator);
  }
  assert.equal(session.result, 'escaped');
  assert.equal(session.fight.progress, 0);
});

test('Relaxed Mode never drains and never escapes from waiting', () => {
  let { session } = setup({ relaxed: true });
  for (let i = 0; i < 200; i++) session = stepSession(session, 1);
  assert.equal(session.result, null);
  assert.equal(isDraining(session), false);
  assert.equal(session.fight.progress, tuning.defaults.startProgress);
});

test('bigger fish give less time: grace shrinks with size class', () => {
  const small = setup({ id: 'minnow' }).session.params.graceSeconds;
  const medium = setup({ id: 'perch' }).session.params.graceSeconds;
  const large = setup({ id: 'bass' }).session.params.graceSeconds;
  assert.ok(small > medium && medium > large);
});

test('session functions never mutate their input', () => {
  const { session, generator } = setup();
  const snapshot = structuredClone(session);
  stepSession(session, 3);
  chooseAnswer(session, wrongIndex(session), generator);
  assert.deepEqual(session, snapshot);
});

test('the streak counts right answers in a row and resets on a wrong one', async () => {
  const { streakCheer } = await import('../src/fight-session.js');
  assert.equal(streakCheer(2), null);
  assert.equal(streakCheer(3), '3 in a row!');
  assert.equal(streakCheer(4), null);
  assert.match(streakCheer(5), /^5 in a row/);
  assert.match(streakCheer(10), /Superstar/);
  assert.equal(streakCheer(11), null);
  assert.match(streakCheer(15), /^15 in a row/);
});

test('the session tracks the streak: up on right answers, back to zero on a wrong one', () => {
  const { session, generator } = setup({ id: 'trout', relaxed: true });
  let s = chooseAnswer(session, session.question.correctIndex, generator);
  s = chooseAnswer(s, s.question.correctIndex, generator);
  assert.equal(s.stats.streak, 2);
  s = chooseAnswer(s, wrongIndex(s), generator);
  assert.equal(s.stats.streak, 0);
  assert.equal(s.stats.correct, 2);
});

test('a missed question comes back after 2 or 3 other questions, with the same answer', () => {
  for (let seed = 1; seed <= 12; seed++) {
    let { generator, session: s } = setup({ seed, relaxed: true });
    const missed = s.question;
    s = chooseAnswer(s, wrongIndex(s), generator);
    assert.equal(s.missed.length, 1);
    assert.equal(s.question, missed, 'the question stays up after a wrong answer');
    const asked = [];
    for (let i = 0; i < 6; i++) {
      s = chooseAnswer({ ...s, lockouts: [], fight: { ...s.fight, progress: 0.3 } }, s.question.correctIndex, generator);
      asked.push(s.question);
    }
    const again = asked.findIndex((q) => q.text === missed.text && q.answer === missed.answer);
    assert.ok(again === 2 || again === 3, `seed ${seed}: re-asked after ${again} other questions`);
    assert.equal(s.missed.length, 0);
    assert.equal(asked[again].choices[asked[again].correctIndex], missed.answer);
  }
});

test('the right answer is shown for two seconds after a wrong answer', () => {
  assert.equal(realTuning.ui.hintSeconds, 2);
});
