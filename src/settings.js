// Player/parent settings. See overview.md section 7 (settings screen) and section 11 (breaks).
// Pure: validation and helpers only; saving lives in storage.js.

import presets from './presets.js';
import { OPERATIONS } from './questions.js';

export const LEVELS = Object.keys(presets);
export const BREAK_OPTIONS = [0, 5, 10, 15, 20]; // minutes of play before a gentle break suggestion; 0 = never
export const CHOICE_OPTIONS = ['auto', 3, 4];
export const FISH_SCALE = Object.freeze({ min: 0.4, max: 5, step: 0.05, version: 2 });

export const DEFAULT_SETTINGS = Object.freeze({
  level: 'beginner',
  operations: ['add', 'sub'],
  choices: 'auto', // 'auto' uses the level's default (3 for ages 5 to 6, 4 for older)
  relaxed: false, // Relaxed Mode: the fish never pulls back
  assist: false, // bigger hook and fish that swim toward it
  breakMinutes: 10,
  sound: true, // sound effects on or off
  volume: 0.6, // 0 to 1, in steps of 0.1
  fishScale: 0.6, // how large the fish are drawn, as a multiple of the roster's base size (0.4 to 5)
  fishScaleVersion: 2, // which size baseline fishScale was saved against (keep equal to FISH_SCALE.version)
  seenIntro: false, // the first-time hints (how to cast and steer) have been shown
  readAloud: false, // speak each question automatically (there is always a "Hear it" button too)
  unlockAll: false, // every cosmetic is available without earning stars (a parent's choice)
  seenStarTip: false, // the one-time note about stars and Dress up has been shown
  seenAnswerTip: false, // the first fight's hint about picking an answer has been shown
  seenFeedTip: false, // a fish has eaten fish food, so the aquarium's "click to feed" hint is gone for good
  voice: '', // the read-aloud voice by name; empty picks the best one on the device
});

/**
 * Turn anything (including garbage from storage) into valid settings.
 * Unknown or invalid fields fall back to their defaults.
 */
export function sanitizeSettings(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_SETTINGS;
  const ops = Array.isArray(r.operations) ? OPERATIONS.filter((op) => r.operations.includes(op)) : [];
  return {
    level: LEVELS.includes(r.level) ? r.level : d.level,
    operations: ops.length ? ops : [...d.operations],
    choices: CHOICE_OPTIONS.includes(r.choices) ? r.choices : d.choices,
    relaxed: typeof r.relaxed === 'boolean' ? r.relaxed : d.relaxed,
    assist: typeof r.assist === 'boolean' ? r.assist : d.assist,
    breakMinutes: BREAK_OPTIONS.includes(r.breakMinutes) ? r.breakMinutes : d.breakMinutes,
    sound: typeof r.sound === 'boolean' ? r.sound : d.sound,
    volume: typeof r.volume === 'number' && Number.isFinite(r.volume) ? Math.round(Math.min(1, Math.max(0, r.volume)) * 10) / 10 : d.volume,
    // Sizes saved before the 60% baseline (no fishScaleVersion) are dropped so everyone starts at the new default.
    fishScale: r.fishScaleVersion === FISH_SCALE.version && typeof r.fishScale === 'number' && Number.isFinite(r.fishScale) ? Math.round(Math.round(Math.min(FISH_SCALE.max, Math.max(FISH_SCALE.min, r.fishScale)) / FISH_SCALE.step) * FISH_SCALE.step * 100) / 100 : d.fishScale,
    fishScaleVersion: FISH_SCALE.version,
    seenIntro: typeof r.seenIntro === 'boolean' ? r.seenIntro : d.seenIntro,
    readAloud: typeof r.readAloud === 'boolean' ? r.readAloud : d.readAloud,
    unlockAll: typeof r.unlockAll === 'boolean' ? r.unlockAll : d.unlockAll,
    seenStarTip: typeof r.seenStarTip === 'boolean' ? r.seenStarTip : d.seenStarTip,
    seenAnswerTip: typeof r.seenAnswerTip === 'boolean' ? r.seenAnswerTip : d.seenAnswerTip,
    seenFeedTip: typeof r.seenFeedTip === 'boolean' ? r.seenFeedTip : d.seenFeedTip,
    voice: typeof r.voice === 'string' ? r.voice.replace(/[\u0000-\u001f<>&"]/g, '').slice(0, 120) : d.voice,
  };
}

/** Settings in the shape createGenerator() expects. */
export function generatorSettings(settings) {
  return {
    level: settings.level,
    operations: settings.operations,
    choices: settings.choices === 'auto' ? undefined : settings.choices,
  };
}

/** Time for a gentle "want a break?" screen? Never interrupts a fight or a cast in progress. */
export function shouldSuggestBreak({ playSeconds, breakMinutes, busy }) {
  return breakMinutes > 0 && !busy && playSeconds >= breakMinutes * 60;
}
