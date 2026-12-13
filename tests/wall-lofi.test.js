/**
 * @file Lofi radio of the second screen: which lives are on air, and their list.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { oncePerTitle, readLives } from '../site/js/wall/lofi/lives.js';
import { livesHtml } from '../site/js/wall/lofi/picker.js';

/**
 * Player that knows some videos.
 * @param {Record<string, object | null>} videos - What it says of each one.
 * @param {number} [empty] - How many times the playlist comes back empty first.
 * @returns {{open: Function, closed: () => number}} Player, and how many times it was closed.
 */
function playerOf(videos, empty = 0) {
  let closed = 0;
  return { open: async () => ({ ids: empty-- > 0 ? [] : Object.keys(videos), check: async (id) => videos[id], close: () => { closed++; } }), closed: () => closed };
}

test('only the lives on air that can be played here are kept', async () => {
  const { open, closed } = playerOf({ rain: { title: 'rain', length: 0 }, ended: { title: 'old radio', length: 75037431 }, refused: null, piano: { title: 'piano', length: 0 } }, 1);
  const steps = [];
  assert.deepEqual(await readLives({ open, onFound: (lives) => steps.push(lives.length) }), [{ id: 'rain', title: 'rain' }, { id: 'piano', title: 'piano' }]);
  assert.deepEqual(steps, [1, 2]);
  assert.equal(closed(), 2, 'a player is closed even when its playlist came back empty');
});

test('without an answer there is no live, and a closed list stops asking', async () => {
  assert.deepEqual(await readLives({ open: playerOf({}).open }), []);
  const end = new AbortController();
  const { open, closed } = playerOf({ a: { title: 'a', length: 0 }, b: { title: 'b', length: 0 } });
  assert.deepEqual(await readLives({ open, signal: end.signal, onFound: () => end.abort() }), []);
  assert.equal(closed(), 1);
});

test('of two lives with the same title, the oldest stays', () => {
  assert.deepEqual(oncePerTitle([{ id: 'new', title: 'a' }, { id: 'b', title: 'b' }, { id: 'old', title: 'a' }]).map((l) => l.id), ['b', 'old']);
});

test('the list escapes the titles and marks the live that plays', () => {
  const html = livesHtml([{ id: 'a', title: '<b>' }, { id: 'b', title: 'b' }], 'b');
  assert.match(html, /&lt;b&gt;/);
  assert.match(html, /value="b" aria-current="true"/);
  assert.equal(html.match(/aria-current/g).length, 1);
});
