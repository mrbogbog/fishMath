// Saving and loading. Everything is stored locally in the browser (nothing leaves the device).
// The storage object is injected (anything with getItem/setItem/removeItem, e.g. localStorage),
// so this is testable and degrades gracefully when storage is blocked or full.

import { sanitizeSettings } from './settings.js';
import { sanitizeCollection } from './collection.js';
import { sanitizeProfiles, freshProfiles } from './profiles.js';

export const STORAGE_KEY = 'fishGame.v2';
export const STORAGE_VERSION = 2;
/** The single-player save from before profiles. It is read once and left alone (profile 1 takes it over). */
export const LEGACY_KEY = 'fishGame.v1';

/**
 * @param {{getItem: Function, setItem: Function, removeItem: Function} | null} storage
 * @param {{validSpeciesIds?: string[]}} [options]
 */
export function createStore(storage, { validSpeciesIds } = {}) {
  function legacy() {
    const data = JSON.parse(storage?.getItem(LEGACY_KEY) ?? 'null');
    if (!data || data.version !== 1) return null;
    const state = freshProfiles();
    state.profiles[0] = { ...state.profiles[0], settings: sanitizeSettings(data.settings), collection: sanitizeCollection(data.collection, validSpeciesIds) };
    return state;
  }
  return {
    /** Always returns { activeId, profiles: [3] }, even if storage is missing, empty, corrupt, or from another version. */
    load() {
      try {
        const text = storage?.getItem(STORAGE_KEY);
        if (text) {
          const data = JSON.parse(text);
          if (data && data.version === STORAGE_VERSION) return sanitizeProfiles(data, validSpeciesIds);
        } else {
          const old = legacy();
          if (old) return old;
        }
      } catch {
        /* fall through to a fresh start */
      }
      return freshProfiles();
    },
    /** Returns true if saved. Failure (blocked or full storage) is silent: the game keeps working in memory. */
    save({ activeId, profiles }) {
      try {
        storage?.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, activeId, profiles }));
        return Boolean(storage);
      } catch {
        return false;
      }
    },
    /** Forget everything that was saved (the old single-player save too). */
    clear() {
      try {
        storage?.removeItem(STORAGE_KEY);
        storage?.removeItem(LEGACY_KEY);
      } catch {
        /* ignore */
      }
    },
  };
}
