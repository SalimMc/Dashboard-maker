/**
 * @file The lives of Lofi Girl that are on air now, read by the browser when the list opens. The official player gives the playlist of
 * the lives of the channel, then is asked about each one, without playing it: a live on air has no length, unlike one that ended.
 */

import { HOST, loadApi, readerBox } from '../videos/youtube.js';

/** Playlist of the lives of a channel: "UULV", then the identifier of the channel without "UC" (not documented by YouTube). */
const LIST = 'UULVSJ4gkVC6NrvII8umztf0Ow';
const MAX_LIVES = 60;
/** Longest wait for the playlist, then for each live (ms). */
const [LIST_MS, ONE_MS] = [12000, 4000];
/** Tries of the playlist, which sometimes comes back empty. */
const TRIES = 3;

/**
 * Opens a player on the playlist.
 * @returns {Promise<{ids: string[], check: (id: string) => Promise<{title: string, length: number} | null>, close: () => void}>} Videos of the
 *   playlist, newest first; `check` gives what the player knows of one, null when YouTube only plays it on its own site.
 */
async function openReader() {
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
      host: HOST, width: 200, height: 200, playerVars: { listType: 'playlist', list: LIST, autoplay: 0 },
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
    ids: (ids || []).filter((id) => /^[\w-]{11}$/.test(id)).slice(0, MAX_LIVES),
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
 * Reads the lives on air.
 * @param {{onFound?: (lives: object[]) => void, signal?: AbortSignal, open?: typeof openReader}} [options] - Called with the lives found so
 *   far, what ends the reading, and how the player is opened (replaced in tests).
 * @returns {Promise<{id: string, title: string}[]>} Newest first; none when YouTube does not answer.
 */
export async function readLives({ onFound = () => {}, signal, open = openReader } = {}) {
  for (let i = 0; i < TRIES && !signal?.aborted; i++) {
    const reader = await open();
    const lives = [];
    try {
      for (const id of reader.ids) {
        const video = await reader.check(id);
        if (signal?.aborted) return [];
        if (!video || video.length || !video.title) continue;
        lives.push({ id, title: video.title });
        onFound(oncePerTitle(lives));
      }
    } finally {
      reader.close();
    }
    if (lives.length) return oncePerTitle(lives);
  }
  return [];
}
