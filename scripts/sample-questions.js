// Print sample questions for eyeballing. Run: npm run questions
//
// Usage: node scripts/sample-questions.js [--level beginner|easy|medium|hard]
//        [--ops add,sub,mul,div] [--choices 3|4] [--count N] [--seed N]

import { createGenerator } from '../src/questions.js';
import { createRng } from '../src/rng.js';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const level = args.level ?? 'beginner';
const operations = args.ops ? args.ops.split(',') : undefined;
const choices = args.choices ? Number(args.choices) : undefined;
const count = Number(args.count ?? 12);
const seed = Number(args.seed ?? 1);

const gen = createGenerator({ level, operations, choices }, createRng(seed));
console.log(`level=${level} ops=${operations?.join(',') ?? 'all'} choices=${choices ?? 'level default'} seed=${seed}\n`);
for (let i = 0; i < count; i++) {
  const q = gen.next();
  const shown = q.choices.map((c, idx) => (idx === q.correctIndex ? `[${c}]` : ` ${c} `)).join('  ');
  console.log(`${q.text.padEnd(10)} = ?   ${shown}`);
}
console.log('\n[brackets] mark the correct answer.');
