import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, howToHtml } from '../src/howto.js';
import { sanitizeSettings } from '../src/settings.js';

test('the guide walks through the whole tutorial in order', () => {
  const titles = PAGES.map((p) => p.title);
  assert.deepEqual(titles, ['Cast your line', 'Steer to a fish', 'Reel it in', 'Stars and Dress up', 'For parents']);
  const text = PAGES.map((p) => p.body.join(' ')).join(' ');
  assert.match(text, /number keys 1, 2, 3 or 4/, 'how to answer');
  assert.match(text, /Unlock all cosmetics/, 'the parent reminder');
});

test('every page renders with its step number and dots', () => {
  PAGES.forEach((page, i) => {
    const html = howToHtml(i);
    assert.match(html, new RegExp(`Step ${i + 1} of ${PAGES.length}`));
    assert.match(html, new RegExp(`<h3>${page.title}</h3>`));
    assert.equal((html.match(/class="dot/g) ?? []).length, PAGES.length);
    assert.equal((html.match(/class="dot on"/g) ?? []).length, 1);
  });
  assert.equal(howToHtml(-5), howToHtml(0), 'out of range is clamped');
  assert.equal(howToHtml(99), howToHtml(PAGES.length - 1));
});

test('the first-fight hint is remembered', () => {
  assert.equal(sanitizeSettings({}).seenAnswerTip, false);
  assert.equal(sanitizeSettings({ seenAnswerTip: true }).seenAnswerTip, true);
  assert.equal(sanitizeSettings({ seenAnswerTip: 1 }).seenAnswerTip, false);
});
