// Player profiles: three players on one device, each with their own settings, collection and practice stats.
// Pure: every function returns new data. See TODO.md, Stage 5.

import { DEFAULT_SETTINGS, sanitizeSettings } from './settings.js';
import { emptyCollection, sanitizeCollection } from './collection.js';
import { defaultLook, sanitizeLook } from './cosmetics.js';
import { defaultTank, sanitizeTank } from './aquarium.js';

export const PROFILE_COUNT = 3;
export const NAME_MAX = 12;
const OPS = ['add', 'sub', 'mul', 'div'];
const MISSED_KEEP = 40; // how many different missed questions to remember per player

export const defaultName = (id) => `Player ${id}`;

/** A trimmed, length-limited name; blank or junk becomes the fallback. */
export function sanitizeName(raw, fallback) {
  const name = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim() : '';
  return name || fallback;
}

export function emptyStats() {
  return { playSeconds: 0, answers: Object.fromEntries(OPS.map((op) => [op, { right: 0, wrong: 0 }])), missed: {} };
}

const count = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

export function sanitizeStats(raw) {
  const out = emptyStats();
  if (!raw || typeof raw !== 'object') return out;
  out.playSeconds = Number.isFinite(raw.playSeconds) && raw.playSeconds > 0 ? Math.round(raw.playSeconds) : 0;
  for (const op of OPS) {
    out.answers[op] = { right: count(raw.answers?.[op]?.right), wrong: count(raw.answers?.[op]?.wrong) };
  }
  if (raw.missed && typeof raw.missed === 'object') {
    const entries = Object.entries(raw.missed).filter(([text, n]) => typeof text === 'string' && text.length <= 24 && count(n) > 0);
    entries.sort((a, b) => b[1] - a[1]);
    for (const [text, n] of entries.slice(0, MISSED_KEEP)) out.missed[text] = count(n);
  }
  return out;
}

/** Count one answer. A wrong answer also remembers the question, so a parent can see what is hard. */
export function recordAnswer(stats, op, text, correct) {
  if (!OPS.includes(op)) return stats;
  const a = stats.answers[op];
  const answers = { ...stats.answers, [op]: { right: a.right + (correct ? 1 : 0), wrong: a.wrong + (correct ? 0 : 1) } };
  if (correct) return { ...stats, answers };
  let missed = { ...stats.missed, [text]: (stats.missed[text] ?? 0) + 1 };
  const keys = Object.keys(missed);
  if (keys.length > MISSED_KEEP) {
    const weakest = keys.reduce((lo, k) => (missed[k] < missed[lo] ? k : lo));
    if (weakest !== text) delete missed[weakest];
    else missed = stats.missed; // the new one is the weakest: do not remember it
  }
  return { ...stats, answers, missed };
}

export function addPlayTime(stats, seconds) {
  return seconds > 0 ? { ...stats, playSeconds: stats.playSeconds + seconds } : stats;
}

/** Per operation: answers, and the share that were right (null when there are no answers yet). */
export function opSummary(stats) {
  return OPS.map((op) => {
    const { right, wrong } = stats.answers[op];
    const total = right + wrong;
    return { op, right, wrong, total, percent: total ? Math.round((right / total) * 100) : null };
  });
}

/** The questions missed most often, worst first. */
export function topMissed(stats, n = 5) {
  return Object.entries(stats.missed).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([text, times]) => ({ text, times }));
}

export function defaultProfile(id) {
  return { id, name: defaultName(id), settings: sanitizeSettings(DEFAULT_SETTINGS), collection: emptyCollection(), stats: emptyStats(), look: defaultLook(), seenStars: 0, tank: defaultTank(), grade: null };
}

export function sanitizeProfile(raw, id, validSpeciesIds) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    id,
    name: sanitizeName(r.name, defaultName(id)),
    settings: sanitizeSettings(r.settings),
    collection: sanitizeCollection(r.collection, validSpeciesIds),
    stats: sanitizeStats(r.stats),
    look: sanitizeLook(r.look),
    seenStars: count(r.seenStars),
    tank: sanitizeTank(r.tank, validSpeciesIds),
    grade: Number.isInteger(r.grade) && r.grade >= 0 && r.grade <= 6 ? r.grade : null,
  };
}

/** Exactly PROFILE_COUNT valid profiles and a valid active id, whatever was saved. */
export function sanitizeProfiles(raw, validSpeciesIds) {
  const list = Array.isArray(raw?.profiles) ? raw.profiles : [];
  const profiles = Array.from({ length: PROFILE_COUNT }, (_, i) => sanitizeProfile(list[i], i + 1, validSpeciesIds));
  const activeId = Number.isInteger(raw?.activeId) && raw.activeId >= 1 && raw.activeId <= PROFILE_COUNT ? raw.activeId : 1;
  return { activeId, profiles };
}

export function freshProfiles() {
  return sanitizeProfiles(null);
}

/** Replace one profile with an updated copy. */
export function updateProfile(state, id, change) {
  return { ...state, profiles: state.profiles.map((p) => (p.id === id ? { ...p, ...change } : p)) };
}

/** A question only an adult will answer quickly, to keep young players out of the settings. */
export function parentChallenge(rng) {
  const a = 11 + Math.floor(rng() * 9); // 11 to 19
  const b = 6 + Math.floor(rng() * 4); // 6 to 9
  return { text: `${a} \u00d7 ${b}`, answer: a * b };
}
