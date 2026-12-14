/**
 * @file Lofi radio of the second screen: which lives are on air, and their list.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastLives, oncePerTitle, readLives, withKnown } from '../site/js/wall/lofi/lives.js';
import { livesHtml } from '../site/js/wall/lofi/picker.js';
import { nextState } from '../site/js/wall/lofi/player.js';
import { ENDED, PAUSED, PLAYING } from '../site/js/wall/videos/youtube.js';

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
  assert.deepEqual(await readLives({ open, onFound: (lives) => steps.push(lives.length) }), { lives: [{ id: 'rain', title: 'rain' }, { id: 'piano', title: 'piano' }], complete: true });
  assert.deepEqual(steps, [1, 2]);
  assert.equal(closed(), 3, 'a player is closed even when its playlist came back empty');
});

test('without an answer there is no live, and a closed list stops asking', async () => {
  assert.deepEqual(await readLives({ open: playerOf({}).open }), { lives: [], complete: false });
  const end = new AbortController();
  const { open, closed } = playerOf({ a: { title: 'a', length: 0 }, b: { title: 'b', length: 0 } }, { old: { title: 'old', length: 874 } });
  const found = await readLives({ open, signal: end.signal, onFound: () => end.abort() });
  assert.deepEqual(found, { lives: [{ id: 'a', title: 'a' }], complete: false }, 'what was found is kept for the next time');
  assert.equal(closed(), 2, 'every player is closed');
});

test('a premiere, which is among the last videos, comes first', async () => {
  const { open } = playerOf({ rain: { title: 'rain', length: 0 } }, { winter: { title: 'winter', length: 0 }, old: { title: 'old', length: 874 } });
  assert.deepEqual((await readLives({ open })).lives.map((l) => l.id), ['winter', 'rain']);
});

test('of two lives with the same title, the oldest stays', () => {
  assert.deepEqual(oncePerTitle([{ id: 'new', title: 'a' }, { id: 'b', title: 'b' }, { id: 'old', title: 'a' }]).map((l) => l.id), ['b', 'old']);
});

test('what is found shows at once, before the lives of last time', () => {
  const [winter, rain, piano] = ['winter', 'rain', 'piano'].map((title) => ({ id: title, title }));
  assert.deepEqual(withKnown([winter, rain], [rain, piano]), [winter, rain, piano]);
  assert.deepEqual(withKnown([{ id: 'again', title: 'rain' }], [rain]), [{ id: 'again', title: 'rain' }], 'a live that started again replaces the old one');
});

test('a reading where YouTube did not answer about a live is not complete', async () => {
  const { open } = playerOf({ rain: { title: 'rain', length: 0 }, slow: undefined }, { old: { title: 'old', length: 874 } });
  assert.deepEqual(await readLives({ open }), { lives: [{ id: 'rain', title: 'rain' }], complete: false });
});

test('only what looks like lives is taken from the memory of the browser', () => {
  const rain = { id: 'rFZHOHl-L8A', title: 'rain' };
  assert.deepEqual(lastLives({ lives: [null, rain, { id: 'x', title: 'x' }, { id: rain.id }], at: 1000 }, 2000), { lives: [rain], fresh: true });
  assert.equal(lastLives({ lives: [rain], at: 1000 }, 1e9).fresh, false);
  for (const lives of [undefined, 'x', { a: 1 }]) assert.deepEqual(lastLives({ lives, at: 1000 }, 2000), { lives: [], fresh: false });
});

test('a live plays once its time moves, and goes on at once after a pause', () => {
  assert.equal(nextState('starting', PLAYING, 0), 'starting', 'an advertisement');
  assert.equal(nextState('starting', PLAYING, 3), 'playing');
  assert.equal(nextState('paused', PLAYING, 8), 'playing');
  assert.equal(nextState('playing', PAUSED, 8), 'paused');
  assert.equal(nextState('playing', ENDED, 8), 'ended');
  assert.equal(nextState('paused', 3, 0), 'paused', 'loading does not change it');
});

test('the list escapes the titles and marks the live that plays', () => {
  const html = livesHtml([{ id: 'a', title: '<b>' }, { id: 'b', title: 'b' }], 'b');
  assert.match(html, /&lt;b&gt;/);
  assert.match(html, /value="b" aria-current="true"/);
  assert.equal(html.match(/aria-current/g).length, 1);
});
