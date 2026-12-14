/**
 * @file Lofi radio of the second screen: which lives are on air, and their list.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { oncePerTitle, readLives, withKnown } from '../site/js/wall/lofi/lives.js';
import { livesHtml } from '../site/js/wall/lofi/picker.js';

/**
 * Player that knows some videos.
 * @param {Record<string, object | null>} videos - What it says of each live of the channel.
 * @param {Record<string, object | null>} [last] - The same for its last videos.
 * @param {number} [empty] - How many times the playlist comes back empty first.
 * @returns {{open: Function, closed: () => number}} Player, and how many times it was closed.
 */
function playerOf(videos, last = {}, empty = 0) {
  let closed = 0;
  const open = async (list) => {
    const known = list.startsWith('UULV') ? videos : last;
    return { ids: known === videos && empty-- > 0 ? [] : Object.keys(known), check: async (id) => known[id], close: () => { closed++; } };
  };
  return { open, closed: () => closed };
}

test('only the lives on air that can be played here are kept', async () => {
  const { open, closed } = playerOf({ rain: { title: 'rain', length: 0 }, ended: { title: 'old radio', length: 75037431 }, refused: null, piano: { title: 'piano', length: 0 } }, { video: { title: 'video', length: 600 } }, 1);
  const steps = [];
  assert.deepEqual(await readLives({ open, onFound: (lives) => steps.push(lives.length) }), [{ id: 'rain', title: 'rain' }, { id: 'piano', title: 'piano' }]);
  assert.deepEqual(steps, [1, 2]);
  assert.equal(closed(), 3, 'a player is closed even when its playlist came back empty');
});

test('without an answer there is no live, and a closed list stops asking', async () => {
  assert.deepEqual(await readLives({ open: playerOf({}).open }), []);
  const end = new AbortController();
  const { open, closed } = playerOf({ a: { title: 'a', length: 0 }, b: { title: 'b', length: 0 } }, { old: { title: 'old', length: 874 } });
  assert.deepEqual(await readLives({ open, signal: end.signal, onFound: () => end.abort() }), []);
  assert.equal(closed(), 2, 'every player is closed');
});

test('a premiere, which is among the last videos, comes first', async () => {
  const { open } = playerOf({ rain: { title: 'rain', length: 0 } }, { winter: { title: 'winter', length: 0 }, old: { title: 'old', length: 874 } });
  assert.deepEqual((await readLives({ open })).map((l) => l.id), ['winter', 'rain']);
});

test('of two lives with the same title, the oldest stays', () => {
  assert.deepEqual(oncePerTitle([{ id: 'new', title: 'a' }, { id: 'b', title: 'b' }, { id: 'old', title: 'a' }]).map((l) => l.id), ['b', 'old']);
});

test('what is found shows at once, before the lives of last time', () => {
  const [winter, rain, piano] = ['winter', 'rain', 'piano'].map((title) => ({ id: title, title }));
  assert.deepEqual(withKnown([winter, rain], [rain, piano]), [winter, rain, piano]);
});

test('the list escapes the titles and marks the live that plays', () => {
  const html = livesHtml([{ id: 'a', title: '<b>' }, { id: 'b', title: 'b' }], 'b');
  assert.match(html, /&lt;b&gt;/);
  assert.match(html, /value="b" aria-current="true"/);
  assert.equal(html.match(/aria-current/g).length, 1);
});
