// Grade levels: a player's grade picks their starting math level and operations. Pure.
// The grade is also saved on the profile, for future reading levels and the new-player intro (see IDEAS.md).

/** Kindergarten to grade 6. `level` is a preset in presets.js, `operations` the starting operations. */
export const GRADES = [
  { id: 0, short: 'K', label: 'Kindergarten', level: 'beginner', operations: ['add', 'sub'] },
  { id: 1, short: '1', label: 'Grade 1', level: 'beginner', operations: ['add', 'sub'] },
  { id: 2, short: '2', label: 'Grade 2', level: 'easy', operations: ['add', 'sub'] },
  { id: 3, short: '3', label: 'Grade 3', level: 'medium', operations: ['add', 'sub', 'mul'] },
  { id: 4, short: '4', label: 'Grade 4', level: 'medium', operations: ['add', 'sub', 'mul', 'div'] },
  { id: 5, short: '5', label: 'Grade 5', level: 'hard', operations: ['add', 'sub', 'mul', 'div'] },
  { id: 6, short: '6+', label: 'Grade 6 and up', level: 'hard', operations: ['add', 'sub', 'mul', 'div'] },
];

export const findGrade = (id) => GRADES.find((g) => g.id === id) ?? null;

/** Settings that change when a grade is chosen. A parent can still adjust them in Settings afterward. */
export function gradeSettings(id) {
  const g = findGrade(id);
  return g ? { level: g.level, operations: [...g.operations] } : null;
}
