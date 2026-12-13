/**
 * @file Last videos of a YouTube channel, live and without a key: the official player
 * (https://developers.google.com/youtube/iframe_api_reference) lists a playlist without playing it, and every channel has a
 * playlist of its videos.
 */

import { HOST, loadApi, readerBox } from './youtube.js';

const TIMEOUT_MS = 12000;
const MAX_IDS = 15;
/** Beginnings of the playlists of a channel: its videos without the Shorts (not documented by YouTube), and all of them. */
export const LISTS = ['UULF', 'UU'];
/** Tries of a playlist: about one reading in ten comes back empty, at random. */
const TRIES = 3;

/**
 * Reads a playlist with a new player: one that is used again answers with the previous playlist.
 * @param {string} list - Playlist.
 * @returns {Promise<{ids: string[], refused: boolean}>} Videos, newest first; none when YouTube does not answer, `refused` when it
 *   says that there is no such playlist.
 */
async function readList(list) {
  const YT = await loadApi();
  const box = readerBox();
  let player;
  let timer;
  try {
    return await new Promise((resolve) => {
      const end = (ids, refused = false) => resolve({ ids: (ids || []).filter((id) => /^[\w-]{11}$/.test(id)).slice(0, MAX_IDS), refused });
      timer = setTimeout(end, TIMEOUT_MS);
      player = new YT.Player(box.firstChild, {
        host: HOST, width: 200, height: 200, playerVars: { listType: 'playlist', list, autoplay: 0 },
        events: { onReady: ({ target }) => end(target.getPlaylist()), onError: () => end([], true) },
      });
    });
  } finally {
    clearTimeout(timer);
    player?.destroy?.();
    box.remove();
  }
}

/**
 * Reads the last videos of a channel.
 * @param {string} channelId - "UC…".
 * @param {string} [known] - Beginning of the playlist that answered before: never another one then, or Shorts would look new.
 * @param {(list: string) => Promise<{ids: string[], refused: boolean}>} [read] - Reads a playlist; replaced in tests.
 * @returns {Promise<{list: string, ids: string[]} | null>} Beginning of the playlist and its videos, newest first; null when nothing
 *   came back, which never means that the channel is empty.
 */
export async function readChannel(channelId, known, read = readList) {
  for (const list of LISTS.includes(known) ? [known] : LISTS) {
    for (let i = 0; i < TRIES; i++) {
      const { ids, refused } = await read(list + channelId.slice(2));
      if (ids.length) return { list, ids };
      if (refused) break;
    }
  }
  return null;
}
