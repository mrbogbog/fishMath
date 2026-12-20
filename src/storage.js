// Saving and loading. Everything is stored locally in the browser (nothing leaves the device).
// The storage object is injected (anything with getItem/setItem/removeItem, e.g. localStorage),
// so this is testable and degrades gracefully when storage is blocked or full.

import { DEFAULT_SETTINGS, sanitizeSettings } from './settings.js';
import { emptyCollection, sanitizeCollection } from './collection.js';

export const STORAGE_KEY = 'fishGame.v1';
export const STORAGE_VERSION = 1;

/**
 * @param {{getItem: Function, setItem: Function, removeItem: Function} | null} storage
 * @param {{validSpeciesIds?: string[]}} [options]
 */
export function createStore(storage, { validSpeciesIds } = {}) {
  const defaults = () => ({ settings: sanitizeSettings(DEFAULT_SETTINGS), collection: emptyCollection() });
  return {
    /** Always returns valid state, even if storage is missing, empty, corrupt, or from another version. */
    load() {
      try {
        const text = storage?.getItem(STORAGE_KEY);
        if (!text) return defaults();
        const data = JSON.parse(text);
        if (!data || data.version !== STORAGE_VERSION) return defaults();
        return { settings: sanitizeSettings(data.settings), collection: sanitizeCollection(data.collection, validSpeciesIds) };
      } catch {
        return defaults();
      }
    },
    /** Returns true if saved. Failure (blocked or full storage) is silent: the game keeps working in memory. */
    save({ settings, collection }) {
      try {
        storage?.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, settings, collection }));
        return Boolean(storage);
      } catch {
        return false;
      }
    },
    /** Forget everything that was saved. */
    clear() {
      try {
        storage?.removeItem(STORAGE_KEY);
      } catch {
        /* ignore */
      }
    },
  };
}
