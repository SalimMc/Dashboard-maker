/**
 * @file The lives of Lofi Girl that are on air now, read by the browser when the list opens. The official player gives the playlists
 * of the channel, then is asked about each video, without playing it: a live on air has no length, unlike one that ended.
 */

import { CUED, openPlaylist } from '../../core/youtube.js';

/** Identifier of the channel without "UC". After "UULV" it names the playlist of its lives, after "UULF" the one of its videos (not documented by YouTube). */
const CHANNEL = 'SJ4gkVC6NrvII8umztf0Ow';
/** Where the lives are. A premiere, a video shown live when it comes out, is among the last videos. */
const SOURCES = [{ list: `UULF${CHANNEL}`, max: 5 }, { list: `UULV${CHANNEL}`, max: 60 }];
/** Longest wait for one live (ms). */
const ONE_MS = 4000;
/** Tries of the playlist, which sometimes comes back empty. */
const TRIES = 3;
/** Time during which the lives found are not asked about again (ms). */
const FRESH_MS = 5 * 60000;

/**
 * Opens a player on a playlist.
 * @param {string} list - Playlist.
 * @param {AbortSignal} [signal] - Ends the waits at once.
 * @returns {Promise<{ids: string[], check: (id: string) => Promise<{title: string, length: number} | null | undefined>, close: () => void}>}
 *   Videos of the playlist, newest first; `check` gives what the player knows of one, null when YouTube only plays it on its own site,
 *   undefined when it does not answer.
 */
async function openReader(list, signal) {
  let asked = null;
  let answer = () => {};
  const { player, ids, close } = await openPlaylist(list, {
    signal,
    onError: () => answer(null),
    onStateChange: ({ data, target }) => {
      const { video_id: id, title } = target.getVideoData();
      if (asked && id === asked && data === CUED) answer({ title, length: target.getDuration() });
    },
  });
  signal?.addEventListener('abort', () => answer());
  const check = (id) => new Promise((resolve) => {
    const timer = setTimeout(resolve, ONE_MS);
    answer = (video) => {
      clearTimeout(timer);
      resolve(video);
    };
    asked = id;
    player.cueVideoById(id);
  });
  return { ids, check, close };
}

/**
 * Leaves out the lives that have the title of another one: the oldest, at the end of the list, is the one that stays.
 * @param {{id: string, title: string}[]} lives - Lives, newest first.
 * @returns {{id: string, title: string}[]} In the same order.
 */
export const oncePerTitle = (lives) => lives.filter((live, i) => !lives.slice(i + 1).some((other) => other.title === live.title));

/**
 * List to show while the lives are read: those found, then the others of last time. A live that started again has another identifier and the
 * same title.
 * @param {{id: string, title: string}[]} found - Lives found so far.
 * @param {{id: string, title: string}[]} known - Lives of last time.
 * @returns {{id: string, title: string}[]} Lives.
 */
export const withKnown = (found, known) => [...found, ...known.filter(({ id, title }) => !found.some((live) => live.id === id || live.title === title))];

/**
 * Reads what was saved in the browser, where anything may have been written.
 * @param {{lives?: unknown, at?: unknown}} saved - Saved value.
 * @param {number} now - Current time (ms).
 * @returns {{lives: {id: string, title: string}[], fresh: boolean}} Lives of last time, and whether they were all read a moment ago.
 */
export function lastLives({ lives, at }, now) {
  const known = (Array.isArray(lives) ? lives : []).filter((l) => /^[\w-]{11}$/.test(l?.id) && typeof l.title === 'string');
  return { lives: known, fresh: known.length > 0 && now - at >= 0 && now - at < FRESH_MS };
}

/**
 * Reads the lives of one playlist.
 * @param {{list: string, max: number}} source - Playlist, and how many of its first videos to ask about.
 * @param {{onFound: (lives: object[]) => void, signal?: AbortSignal, open: typeof openReader}} options - See readLives().
 * @returns {Promise<boolean>} Whether YouTube answered about every video.
 */
async function readSource({ list, max }, { onFound, signal, open }) {
  for (let i = 0; i < TRIES && !signal?.aborted; i++) {
    const reader = await open(list, signal);
    const lives = [];
    let complete = reader.ids.length > 0;
    try {
      for (const id of reader.ids.slice(0, max)) {
        if (signal?.aborted) return false;
        const video = await reader.check(id);
        if (video === undefined) complete = false;
        if (!video || video.length || !video.title) continue;
        lives.push({ id, title: video.title });
        onFound(lives);
      }
    } finally {
      reader.close();
    }
    if (reader.ids.length) return complete;
  }
  return false;
}

/**
 * Reads the lives on air.
 * @param {{onFound?: (lives: object[]) => void, signal?: AbortSignal, open?: typeof openReader}} [options] - Called with the lives found so
 *   far, what ends the reading, and how the player is opened (replaced in tests).
 * @returns {Promise<{lives: {id: string, title: string}[], complete: boolean}>} The premieres, then the lives, newest first, and whether
 *   YouTube answered about all of them.
 */
export async function readLives({ onFound = () => {}, signal, open = openReader } = {}) {
  const found = SOURCES.map(() => []);
  const all = () => oncePerTitle(found.flat());
  const answered = await Promise.all(SOURCES.map((source, i) => readSource(source, {
    signal, open,
    onFound: (lives) => {
      found[i] = lives;
      if (!signal?.aborted) onFound(all());
    },
  })));
  return { lives: all(), complete: answered.every(Boolean) && !signal?.aborted };
}
