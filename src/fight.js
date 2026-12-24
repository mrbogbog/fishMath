// Reel-in fight model. See overview.md section 5.
//
// Pure functions only: no DOM, no rendering, no clocks, no randomness.
// State is never mutated; every function returns a new state object.
//
// progress: 0 = fish at its depth (escaped), 1 = fish at the surface (caught).

/**
 * @typedef {Object} FightParams
 * @property {number} startProgress
 * @property {number} pullPerCorrect
 * @property {number} drainPerSecond
 * @property {number} graceSeconds
 * @property {number} wrongPenalty
 * @property {number} [introSeconds]  Extra time before the first question starts draining.
 * @property {number} lockoutSeconds  Used by the UI to disable a wrong button; not tracked in state.
 *
 * @typedef {Object} FightState
 * @property {number} progress
 * @property {'fighting'|'caught'|'escaped'} status
 * @property {number} sinceQuestion  Seconds since the current question appeared.
 */

/**
 * Combine global tuning, the fish's size class, and per-fish overrides.
 * Precedence (low to high): defaults, size class, fish.fight, Relaxed Mode.
 * @param {{sizeClass: string, fight?: Partial<FightParams>}} fish
 * @param {object} tuning  Contents of tuning.json.
 * @param {{relaxed?: boolean}} [options]
 * @returns {Readonly<FightParams>}
 */
export function resolveParams(fish, tuning, { relaxed = false } = {}) {
  const sizeClass = tuning.sizeClasses[fish.sizeClass];
  if (!sizeClass) throw new Error(`Unknown sizeClass: ${fish.sizeClass}`);
  const d = tuning.defaults;
  const params = {
    startProgress: d.startProgress,
    pullPerCorrect: d.pullPerCorrect * sizeClass.pullMult,
    drainPerSecond: d.drainPerSecond * sizeClass.drainMult,
    graceSeconds: sizeClass.graceSeconds,
    wrongPenalty: d.wrongPenalty,
    lockoutSeconds: d.lockoutSeconds,
    introSeconds: d.introSeconds ?? 0,
    ...fish.fight,
  };
  if (relaxed) params.drainPerSecond = 0;
  return Object.freeze(params);
}

/** @param {FightParams} params @returns {FightState} */
export function createFight(params) {
  return resolve({ progress: params.startProgress, status: 'fighting', sinceQuestion: -(params.introSeconds ?? 0) });
}

/**
 * Advance time. Drain only applies once the grace window has passed, and the
 * result is exact for any dt (no need to step in small increments).
 * @param {FightState} state @param {FightParams} params @param {number} dt seconds
 * @returns {FightState}
 */
export function step(state, params, dt) {
  if (state.status !== 'fighting' || dt <= 0) return state;
  const sinceQuestion = state.sinceQuestion + dt;
  const drainTime = Math.max(0, sinceQuestion - Math.max(state.sinceQuestion, params.graceSeconds));
  return resolve({
    ...state,
    sinceQuestion,
    progress: state.progress - params.drainPerSecond * drainTime,
  });
}

/**
 * Apply an answer. A correct answer pulls the fish up and starts a new question
 * (resetting the grace timer). A wrong answer applies the penalty; the question
 * stays up, so the timer keeps running.
 * @param {FightState} state @param {FightParams} params @param {boolean} correct
 * @returns {FightState}
 */
export function answer(state, params, correct) {
  if (state.status !== 'fighting') return state;
  if (correct) {
    return resolve({ ...state, progress: state.progress + params.pullPerCorrect, sinceQuestion: 0 });
  }
  return resolve({ ...state, progress: state.progress - params.wrongPenalty });
}

/** Clamp progress and set terminal status. */
function resolve(state) {
  const progress = Math.min(1, Math.max(0, state.progress));
  const status = progress >= 1 ? 'caught' : progress <= 0 ? 'escaped' : state.status;
  return { ...state, progress, status };
}
