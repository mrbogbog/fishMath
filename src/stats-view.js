// The parents' progress view, as HTML text. Pure. Only numbers and fixed labels go in, so there is nothing to escape.

import { opSummary, topMissed } from './profiles.js';

const OP_LABEL = { add: 'Adding (+)', sub: 'Subtracting (\u2212)', mul: 'Multiplying (\u00d7)', div: 'Dividing (\u00f7)' };

export function minutesText(seconds) {
  const m = Math.round(seconds / 60);
  if (seconds < 30) return 'less than a minute';
  return m === 1 ? '1 minute' : m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export function statsHtml(stats) {
  const rows = opSummary(stats).filter((o) => o.total > 0);
  const missed = topMissed(stats, 5);
  if (!rows.length && stats.playSeconds < 30) return '<p class="note">Nothing yet. Progress shows up here after this player has fished for a while.</p>';
  const table = rows.length
    ? `<table class="stats"><thead><tr><th>Skill</th><th>Right</th><th>Wrong</th><th>Right rate</th></tr></thead><tbody>${rows
        .map((o) => `<tr><td>${OP_LABEL[o.op]}</td><td>${o.right}</td><td>${o.wrong}</td><td>${o.percent}%</td></tr>`)
        .join('')}</tbody></table>`
    : '';
  const hard = missed.length
    ? `<p>Trickiest questions: ${missed.map((m) => `<b>${m.text}</b> (${m.times}\u00d7)`).join(', ')}</p>`
    : '<p class="note">No missed questions yet.</p>';
  return `<p>Time fishing: <b>${minutesText(stats.playSeconds)}</b></p>${table}${hard}`;
}
