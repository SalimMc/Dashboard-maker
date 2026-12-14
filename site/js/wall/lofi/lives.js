/**
 * @file The lives of Lofi Girl that are on air now, read by the browser when the list opens. The official player gives the playlists
 * of the channel, then is asked about each video, without playing it: a live on air has no length, unlike one that ended.
 */

import { HOST, loadApi, readerBox } from '../videos/youtube.js';

/** Identifier of the channel without "UC". After "UULV" it names the playlist of its lives, after "UULF" the one of its videos (not documented by YouTube). */
const CHANNEL = 'SJ4gkVC6NrvII8umztf0Ow';
/** Where the lives are. A premiere, a video shown live when it comes out, is among the last videos. */
const SOURCES = [{ list: `UULF${CHANNEL}`, max: 5 }, { list: `UULV${CHANNEL}`, max: 60 }];
/** Longest wait for the playlist, then for each live (ms). */
const [LIST_MS, ONE_MS] = [12000, 4000];
/** Tries of the playlist, which sometimes comes back empty. */
const TRIES = 3;

/**
 * Opens a player on a playlist.
 * @param {string} list - Playlist.
 * @returns {Promise<{ids: string[], check: (id: string) => Promise<{title: string, length: number} | null>, close: () => void}>} Videos of the
 *   playlist, newest first; `check` gives what the player knows of one, null when YouTube only plays it on its own site.
 */
async function openReader(list) {
  const YT = await loadApi();
  const box = readerBox();
  let player;
  let answer = () => {};
  const wait = (ms, start) => new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    answer = (value) => {
      clearTimeout(timer);
      resolve(value);
    };
    start();
  });
  let asked = null;
  const ids = await wait(LIST_MS, () => {
    player = new YT.Player(box.firstChild, {
      host: HOST, width: 200, height: 200, playerVars: { listType: 'playlist', list, autoplay: 0 },
      events: {
        onReady: () => answer(player.getPlaylist()),
        onError: () => answer(null),
        onStateChange: ({ data }) => {
          const { video_id: id, title } = player.getVideoData();
          if (asked && id === asked && data === YT.PlayerState.CUED) answer({ title, length: player.getDuration() });
        },
      },
    });
  });
  return {
    ids: (ids || []).filter((id) => /^[\w-]{11}$/.test(id)),
    check: (id) => wait(ONE_MS, () => {
      asked = id;
      player.cueVideoById(id);
    }),
    close: () => {
      player?.destroy?.();
      box.remove();
    },
  };
}

/**
 * Leaves out the lives that have the title of another one: the oldest, at the end of the list, is the one that stays.
 * @param {{id: string, title: string}[]} lives - Lives, newest first.
 * @returns {{id: string, title: string}[]} In the same order.
 */
export const oncePerTitle = (lives) => lives.filter((live, i) => !lives.slice(i + 1).some((other) => other.title === live.title));

/**
 * List to show while the lives are read: those found, then the ones of last time that are still to be asked about.
 * @param {{id: string, title: string}[]} found - Lives found so far.
 * @param {{id: string, title: string}[]} known - Lives of last time.
 * @returns {{id: string, title: string}[]} Lives.
 */
export const withKnown = (found, known) => oncePerTitle([...found, ...known.filter(({ id }) => !found.some((live) => live.id === id))]);

/**
 * Reads the lives of one playlist.
 * @param {{list: string, max: number}} source - Playlist, and how many of its first videos to ask about.
 * @param {{onFound: (lives: object[]) => void, signal?: AbortSignal, open: typeof openReader}} options - See readLives().
 * @returns {Promise<{id: string, title: string}[]>} Newest first.
 */
async function readSource({ list, max }, { onFound, signal, open }) {
  const lives = [];
  for (let i = 0; i < TRIES && !signal?.aborted; i++) {
    const reader = await open(list);
    try {
      for (const id of reader.ids.slice(0, max)) {
        const video = await reader.check(id);
        if (signal?.aborted) return [];
        if (!video || video.length || !video.title) continue;
        lives.push({ id, title: video.title });
        onFound(lives);
      }
    } finally {
      reader.close();
    }
    if (reader.ids.length) break;
  }
  return lives;
}

/**
 * Reads the lives on air.
 * @param {{onFound?: (lives: object[]) => void, signal?: AbortSignal, open?: typeof openReader}} [options] - Called with the lives found so
 *   far, what ends the reading, and how the player is opened (replaced in tests).
 * @returns {Promise<{id: string, title: string}[]>} The premieres, then the lives, newest first; none when YouTube does not answer.
 */
export async function readLives({ onFound = () => {}, signal, open = openReader } = {}) {
  const found = SOURCES.map(() => []);
  const all = () => oncePerTitle(found.flat());
  await Promise.all(SOURCES.map((source, i) => readSource(source, {
    signal, open,
    onFound: (lives) => {
      found[i] = lives;
      onFound(all());
    },
  })));
  return signal?.aborted ? [] : all();
}
