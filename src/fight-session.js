// A fight session: the fight model + questions + per-button lockouts + feedback.
// See overview.md section 5. Pure and DOM-free; the generator is injected so it
// can be seeded in tests. State is never mutated.

import { resolveParams, createFight, step, answer } from './fight.js';

/**
 * @param {{species: object, tuning: object, relaxed?: boolean, generator: {next: () => object}}} options
 */
export function createSession({ species, tuning, relaxed = false, generator, missed = [] }) {
  const params = resolveParams(species, tuning, { relaxed });
  return {
    speciesId: species.id,
    params,
    ui: tuning.ui,
    fight: createFight(params),
    question: generator.next(),
    missed, // wrong answers to ask again: [{ question, wait }], wait = other questions to ask first
    lockouts: [], // seconds remaining per choice index (0 or missing = available)
    hintRemaining: 0, // after a wrong answer, the correct choice is highlighted for a moment
    flash: null, // { kind: 'correct' | 'wrong', remaining } for brief feedback
    stats: { correct: 0, wrong: 0, streak: 0 }, // streak: right answers in a row
    result: null, // null while fighting, then 'caught' or 'escaped'
    resultRemaining: 0, // how long the catch/escape animation still has to play
  };
}

/** Is a choice button currently locked out? */
export function isLocked(session, index) {
  return (session.lockouts[index] ?? 0) > 0;
}

/** True while the fish is pulling back (grace window over, drain running). */
export function isDraining(session) {
  return session.result === null && session.params.drainPerSecond > 0 && session.fight.sinceQuestion > session.params.graceSeconds;
}

/** The next question: a missed one that is due, otherwise a fresh one (which counts down the waits). */
function nextQuestion(session, generator) {
  const due = session.missed.findIndex((m) => m.wait <= 0);
  if (due >= 0) {
    const entry = session.missed[due];
    const question = generator.reshuffle ? generator.reshuffle(entry.question) : entry.question;
    return { question, missed: session.missed.filter((_, i) => i !== due) };
  }
  return { question: generator.next(), missed: session.missed.map((m) => ({ ...m, wait: m.wait - 1 })) };
}

/** Remember a missed question to ask again after 2 or 3 other questions. */
function rememberMissed(session, generator) {
  if (session.missed.some((m) => m.question.text === session.question.text)) return session.missed;
  const wait = generator.roll ? generator.roll(2, 3) : 2;
  return [...session.missed, { question: session.question, wait }];
}

function finish(session) {
  return session.fight.status === 'fighting' ? session : { ...session, result: session.fight.status, resultRemaining: session.ui.resultSeconds };
}

/** Advance time: drain, lockouts, feedback timers, and the result animation timer. */
export function stepSession(session, dt) {
  if (session.result) return { ...session, resultRemaining: Math.max(0, session.resultRemaining - dt) };
  const tick = (v) => Math.max(0, v - dt);
  const flash = session.flash && session.flash.remaining - dt > 0 ? { ...session.flash, remaining: session.flash.remaining - dt } : null;
  return finish({
    ...session,
    fight: step(session.fight, session.params, dt),
    lockouts: session.lockouts.map(tick),
    hintRemaining: tick(session.hintRemaining),
    flash,
  });
}

/** Has the result animation finished, so the world can act on it? */
export function isSessionDone(session) {
  return session.result !== null && session.resultRemaining <= 0;
}

/**
 * Answer by choosing a button. Ignored when the fight is over or that button is locked out.
 * Correct: pull the fish up and ask a new question. Wrong: small penalty, lock that button,
 * and briefly highlight the correct answer so the child learns it.
 */
export function chooseAnswer(session, index, generator) {
  if (session.result || index < 0 || index >= session.question.choices.length || isLocked(session, index)) return session;
  const correct = index === session.question.correctIndex;
  const fight = answer(session.fight, session.params, correct);
  if (correct) {
    const next = fight.status === 'fighting' ? nextQuestion(session, generator) : { question: session.question, missed: session.missed };
    return finish({
      ...session,
      fight,
      question: next.question,
      missed: next.missed,
      lockouts: [],
      hintRemaining: 0,
      flash: { kind: 'correct', remaining: session.ui.flashSeconds },
      stats: { ...session.stats, correct: session.stats.correct + 1, streak: session.stats.streak + 1 },
    });
  }
  const lockouts = [...session.lockouts];
  lockouts[index] = session.params.lockoutSeconds;
  return finish({
    ...session,
    fight,
    missed: rememberMissed(session, generator),
    lockouts,
    hintRemaining: session.ui.hintSeconds,
    flash: { kind: 'wrong', remaining: session.ui.flashSeconds },
    stats: { ...session.stats, wrong: session.stats.wrong + 1, streak: 0 },
  });
}

/**
 * A cheer for reaching a streak of right answers in a row, or null when this length is not a milestone.
 * Milestones: 3, 5, 7, 10, then every 5.
 * @param {number} streak
 * @returns {string | null}
 */
export function streakCheer(streak) {
  if (streak === 3) return '3 in a row!';
  if (streak === 5) return '5 in a row! Amazing!';
  if (streak === 7) return '7 in a row! Wow!';
  if (streak === 10) return '10 in a row! Superstar!';
  if (streak > 10 && streak % 5 === 0) return `${streak} in a row! Unstoppable!`;
  return null;
}
