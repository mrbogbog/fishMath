// The collection: which species the player has caught, and how many of each.
// See overview.md section 10. Pure: every function returns a new collection.
//
// collection = { counts: { [speciesId]: number }, unseen: [speciesId] }
//   unseen = species discovered but not yet looked at in the collection screen ("new fish!" badge).

export function emptyCollection() {
  return { counts: {}, unseen: [] };
}

/**
 * Validate a collection loaded from storage. Unknown species ids (if validIds is given),
 * non-positive counts, and junk are dropped.
 * @param {unknown} raw
 * @param {string[]} [validIds]
 */
export function sanitizeCollection(raw, validIds) {
  const out = emptyCollection();
  if (!raw || typeof raw !== 'object') return out;
  const ok = (id) => typeof id === 'string' && (!validIds || validIds.includes(id));
  for (const [id, n] of Object.entries(raw.counts && typeof raw.counts === 'object' ? raw.counts : {})) {
    if (ok(id) && Number.isInteger(n) && n > 0) out.counts[id] = n;
  }
  out.unseen = (Array.isArray(raw.unseen) ? raw.unseen : []).filter((id, i, all) => ok(id) && out.counts[id] && all.indexOf(id) === i);
  return out;
}

export function isNewSpecies(collection, speciesId) {
  return !collection.counts[speciesId];
}

/** Record one catch. A first catch of a species also marks it unseen (so it gets a NEW badge). */
export function recordCatch(collection, speciesId) {
  const first = isNewSpecies(collection, speciesId);
  return {
    counts: { ...collection.counts, [speciesId]: (collection.counts[speciesId] ?? 0) + 1 },
    unseen: first ? [...collection.unseen, speciesId] : collection.unseen,
  };
}

/** The player has looked at the collection: clear the NEW badges. */
export function markAllSeen(collection) {
  return collection.unseen.length ? { ...collection, unseen: [] } : collection;
}

export function totalCaught(collection) {
  return Object.values(collection.counts).reduce((a, b) => a + b, 0);
}

/**
 * One entry per species in the roster, smallest to largest, for display.
 * @param {object} collection
 * @param {object[]} roster
 */
export function collectionEntries(collection, roster) {
  return [...roster]
    .sort((a, b) => a.size - b.size)
    .map((species) => ({
      species,
      count: collection.counts[species.id] ?? 0,
      discovered: Boolean(collection.counts[species.id]),
      unseen: collection.unseen.includes(species.id),
    }));
}
