// HTML for the collection screen. Pure: returns a string.
// Undiscovered species are shown as a dark silhouette with no name, so nothing is spoiled.

import { fishStyledSvg } from './art.js';
import { collectionEntries } from './collection.js';

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * @param {object} collection
 * @param {object[]} roster
 */
export function collectionHtml(collection, roster) {
  const entries = collectionEntries(collection, roster);
  const found = entries.filter((e) => e.discovered).length;
  const cards = entries.map(({ species, count, discovered, unseen }) => {
    // Hide the real name from the silhouette's accessible label too.
    const art = fishStyledSvg(discovered ? species : { ...species, name: 'Unknown fish' }, 'arcade', { pxPerUnit: 0.5 });
    if (!discovered) {
      return (
        `<div class="coll-card unknown" data-id="${escapeHtml(species.id)}">` +
        `<div class="coll-art silhouette">${art}</div>` +
        `<div class="coll-name">???</div><div class="coll-meta">Not caught yet</div></div>`
      );
    }
    return (
      `<div class="coll-card${unseen ? ' is-new' : ''}" data-id="${escapeHtml(species.id)}">` +
      (unseen ? `<span class="coll-badge">NEW</span>` : '') +
      `<div class="coll-art">${art}</div>` +
      `<div class="coll-name">${escapeHtml(species.name)}</div>` +
      `<div class="coll-meta">${escapeHtml(species.rarity)}, ${escapeHtml(species.sizeClass)}</div>` +
      `<div class="coll-count">Caught: ${count}</div></div>`
    );
  });
  return `<p class="coll-summary">You have found ${found} of ${entries.length} kinds of fish.</p><div class="coll-grid">${cards.join('')}</div>`;
}
