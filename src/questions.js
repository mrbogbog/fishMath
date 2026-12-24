// Question generator. See overview.md section 7.
//
// Pure with respect to its inputs: all randomness comes from the injected rng,
// so a seeded rng gives a reproducible sequence. No DOM, no globals.

import presets from './presets.js';

export const OPERATIONS = ['add', 'sub', 'mul', 'div'];
const SYMBOLS = { add: '+', sub: '\u2212', mul: '\u00d7', div: '\u00f7' };
const WORDS = { add: 'plus', sub: 'minus', mul: 'times', div: 'divided by' };

/**
 * @typedef {Object} Settings
 * @property {string[]} [operations]  Subset of OPERATIONS. Default: all four.
 * @property {'beginner'|'easy'|'medium'|'hard'} [level]  Number-range preset. Default: 'beginner'.
 * @property {3|4} [choices]  Number of answer buttons. Default: the level's value (3 for 5 to 6 year olds, 4 for older).
 *
 * @typedef {Object} Question
 * @property {string} op
 * @property {number} a
 * @property {number} b
 * @property {string} text         Display text, e.g. "7 + 5".
 * @property {string} spokenText   For read-aloud, e.g. "7 plus 5".
 * @property {{text: string, spoken: string}[]} parts  The number, operation and number, shown and spoken (for highlighting while read aloud).
 * @property {number} answer
 * @property {number[]} choices    Sorted ascending so button positions are predictable.
 * @property {number} correctIndex Index of the answer within choices.
 */

/** Validate settings and fill in defaults. */
export function normalizeSettings(settings = {}) {
  const level = settings.level ?? 'beginner';
  const preset = presets[level];
  if (!preset) throw new Error(`Unknown level: ${level}`);
  const operations = settings.operations?.length ? [...new Set(settings.operations)] : [...OPERATIONS];
  for (const op of operations) if (!OPERATIONS.includes(op)) throw new Error(`Unknown operation: ${op}`);
  const choices = settings.choices ?? preset.choices;
  if (choices !== 3 && choices !== 4) throw new Error(`choices must be 3 or 4, got ${choices}`);
  return { level, operations, choices, preset };
}

/**
 * Create a generator. Call next() for each question. The same question is never
 * produced twice in a row (a + b and b + a count as the same).
 * @param {Settings} settings
 * @param {() => number} rng  Returns floats in [0, 1).
 */
export function createGenerator(settings, rng) {
  const s = normalizeSettings(settings);
  let lastKey = null;
  return {
    /** A random whole number in [min, max], from the generator's own rng. */
    roll(min, max) {
      return min + Math.floor(rng() * (max - min + 1));
    },
    /** The same question with its choices shuffled again (for re-asking a missed question). */
    reshuffle(question) {
      const choices = shuffle(question.choices, rng);
      return { ...question, choices, correctIndex: choices.indexOf(question.answer) };
    },
    next() {
      for (let attempt = 0; attempt < 50; attempt++) {
        const op = s.operations[Math.floor(rng() * s.operations.length)];
        const { a, b, answer } = makeOperands(op, s.preset[op], rng);
        const key = questionKey(op, a, b);
        if (key === lastKey && attempt < 49) continue;
        lastKey = key;
        return buildQuestion(op, a, b, answer, s.choices, rng);
      }
      throw new Error('unreachable');
    },
  };
}

function questionKey(op, a, b) {
  return (op === 'add' || op === 'mul') && a > b ? `${op}:${b}:${a}` : `${op}:${a}:${b}`;
}

const randInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));

function pick(rng, spec) {
  return spec.values ? spec.values[Math.floor(rng() * spec.values.length)] : randInt(rng, spec.min, spec.max);
}

/** Choose operands for an operation, respecting the preset's range. */
function makeOperands(op, cfg, rng) {
  if (op === 'add') {
    const a = randInt(rng, 1, cfg.max - 1);
    const b = randInt(rng, 1, cfg.max - a);
    return { a, b, answer: a + b };
  }
  if (op === 'sub') {
    // Never negative, never zero: a > b >= 1.
    const a = randInt(rng, 2, cfg.max);
    const b = randInt(rng, 1, a - 1);
    return { a, b, answer: a - b };
  }
  // mul and div share factor selection. Division is the inverse of multiplication,
  // so it is always exact and never divides by zero.
  let x, y;
  do {
    x = pick(rng, cfg.a);
    y = pick(rng, cfg.b);
  } while (cfg.maxProduct && x * y > cfg.maxProduct);
  if (op === 'mul') return { a: x, b: y, answer: x * y };
  // Randomly pick which factor is the divisor, so (a: 2,5,10) can appear on either side.
  return rng() < 0.5 ? { a: x * y, b: x, answer: y } : { a: x * y, b: y, answer: x };
}

/**
 * Plausible wrong answers, in no particular order, before filtering.
 * Includes off-by-one, the answer to a different operation, and swapped digits.
 * Exported so the rules can be tested directly.
 * @returns {{value: number, kind: string}[]}
 */
export function distractorCandidates(op, a, b, answer) {
  const c = [
    { value: answer + 1, kind: 'off-by-one' },
    { value: answer - 1, kind: 'off-by-one' },
  ];
  if (op === 'add') {
    c.push({ value: Math.abs(a - b), kind: 'wrong-op' }, { value: a * b, kind: 'wrong-op' });
  } else if (op === 'sub') {
    c.push({ value: a + b, kind: 'wrong-op' });
  } else if (op === 'mul') {
    c.push({ value: a + b, kind: 'wrong-op' }, { value: answer + a, kind: 'neighbor-fact' }, { value: answer - a, kind: 'neighbor-fact' });
    c.push({ value: answer + b, kind: 'neighbor-fact' }, { value: answer - b, kind: 'neighbor-fact' });
  } else if (op === 'div') {
    c.push({ value: a - b, kind: 'wrong-op' }, { value: a * b, kind: 'wrong-op' });
  }
  if (answer >= 10) {
    c.push({ value: swapDigits(answer), kind: 'swapped-digits' });
    if (answer >= 20) c.push({ value: answer + 10, kind: 'off-by-ten' }, { value: answer - 10, kind: 'off-by-ten' });
  }
  return c;
}

/** Swap the last two digits: 24 -> 42, 135 -> 153. */
function swapDigits(n) {
  const s = String(n);
  const swapped = s.slice(0, -2) + s.slice(-1) + s.slice(-2, -1);
  return Number(swapped);
}

function buildQuestion(op, a, b, answer, choiceCount, rng) {
  const limit = Math.max(answer * 2, answer + 10); // keep distractors believable
  const valid = (v) => Number.isInteger(v) && v >= 0 && v !== answer && v <= limit;

  // Take candidates in random order, preferring a mix of kinds over repeats of one kind.
  const candidates = shuffle(distractorCandidates(op, a, b, answer).filter((d) => valid(d.value)), rng);
  const chosen = [];
  const usedKinds = new Set();
  for (const pass of [0, 1]) {
    for (const d of candidates) {
      if (chosen.length >= choiceCount - 1) break;
      if (chosen.includes(d.value)) continue;
      if (pass === 0 && usedKinds.has(d.kind)) continue;
      chosen.push(d.value);
      usedKinds.add(d.kind);
    }
  }
  // Fallback for tiny answers where few candidates are valid: nearest unused numbers.
  for (let k = 1; chosen.length < choiceCount - 1; k++) {
    for (const v of [answer + k, answer - k]) {
      if (chosen.length < choiceCount - 1 && valid(v) && !chosen.includes(v)) chosen.push(v);
    }
  }

  const choices = [answer, ...chosen].sort((x, y) => x - y);
  return {
    op,
    a,
    b,
    text: `${a} ${SYMBOLS[op]} ${b}`,
    spokenText: `${a} ${WORDS[op]} ${b}`,
    parts: [
      { text: String(a), spoken: String(a) },
      { text: SYMBOLS[op], spoken: WORDS[op] },
      { text: String(b), spoken: String(b) },
    ],
    answer,
    choices,
    correctIndex: choices.indexOf(answer),
  };
}

function shuffle(items, rng) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
