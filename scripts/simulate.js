// Headless fight simulator for tuning. Run: npm run simulate
// Simulates players with different answer speeds against each size class.
//
// Usage: node scripts/simulate.js [--runs N] [--accuracy 0.9] [--seed N]

import tuning from '../src/tuning.json' with { type: 'json' };
import { resolveParams, createFight, step, answer } from '../src/fight.js';
import { createRng } from '../src/rng.js';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const RUNS = Number(args.runs ?? 2000);
const ACCURACY = Number(args.accuracy ?? 0.9);
const SEED = Number(args.seed ?? 1);

const MEAN_ANSWER_SECONDS = [3, 5, 6, 8, 10, 12];
const SIZE_CLASSES = Object.keys(tuning.sizeClasses);

/**
 * Simulate one fight. A player's time per attempt is mean * uniform(0.6, 1.4).
 * After a wrong answer they retry faster (they have already read the question).
 */
function simulateFight(params, meanSeconds, accuracy, rng) {
  let state = createFight(params);
  let questions = 0;
  let elapsed = 0;
  while (state.status === 'fighting') {
    let attempts = 0;
    let correct = false;
    while (!correct && state.status === 'fighting') {
      const t = meanSeconds * (0.6 + 0.8 * rng()) * (attempts === 0 ? 1 : 0.5);
      state = step(state, params, t);
      elapsed += t;
      if (state.status !== 'fighting') break;
      correct = rng() < accuracy;
      state = answer(state, params, correct);
      attempts++;
    }
    questions++;
  }
  return { caught: state.status === 'caught', elapsed, questions };
}

function runCell(sizeClass, meanSeconds, relaxed) {
  const params = resolveParams({ sizeClass }, tuning, { relaxed });
  const rng = createRng(SEED);
  let caught = 0, time = 0, questions = 0, inTarget = 0;
  for (let i = 0; i < RUNS; i++) {
    const r = simulateFight(params, meanSeconds, ACCURACY, rng);
    if (r.caught) caught++;
    time += r.elapsed;
    questions += r.questions;
    if (r.elapsed >= 20 && r.elapsed <= 40) inTarget++;
  }
  return {
    catchRate: caught / RUNS,
    avgSeconds: time / RUNS,
    avgQuestions: questions / RUNS,
    inTarget: inTarget / RUNS,
  };
}

function printTable(title, relaxed) {
  console.log(`\n${title}`);
  console.log(`(${RUNS} fights per cell, accuracy ${ACCURACY}, seed ${SEED})\n`);
  const header = ['mean answer time', ...SIZE_CLASSES.map((s) => s.padEnd(26))];
  console.log(header.join(' | '));
  console.log(header.map((h) => '-'.repeat(h.length)).join('-+-'));
  for (const m of MEAN_ANSWER_SECONDS) {
    const cells = SIZE_CLASSES.map((s) => {
      const r = runCell(s, m, relaxed);
      const text = `catch ${(r.catchRate * 100).toFixed(0).padStart(3)}% ${r.avgSeconds.toFixed(0).padStart(3)}s ${r.avgQuestions.toFixed(1)}q`;
      return text.padEnd(26);
    });
    console.log([`${m}s`.padEnd('mean answer time'.length), ...cells].join(' | '));
  }
}

printTable('Normal mode: catch rate, average fight length, average questions', false);
printTable('Relaxed Mode (no drain)', true);

console.log('\nTargets (overview.md section 5): fights of ~20-40s; ~5s answerers catch nearly everything;');
console.log('~8s answerers catch small/medium usually and large fish rarely.');
