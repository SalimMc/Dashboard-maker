/**
 * @file Player of a live. It is kept in <body>, over the place the second screen leaves for it: the screen is drawn again when new data
 * arrives or the theme changes, and a player that is moved or drawn again would start over. It ends with the second screen.
 */

import { HOST, loadApi } from '../videos/youtube.js';

/** How often the start of a live and the place of the player are checked (ms). */
const CHECK_MS = 500;

let current = null; // { live, state, box, player }
let place = null; // element it covers
let tell = () => {};

/**
 * What is played.
 * @returns {{live: {id: string, title: string}, state: 'starting'|'playing'|'paused'|'ended'|'error'} | null} Nothing when no live was picked.
 */
export const playing = () => current;

/** Puts the player over its place, to be called when the page around it has changed. */
export function cover() {
  if (!current || !place) return;
  const { left, top, width, height } = place.getBoundingClientRect();
  Object.assign(current.box.style, { left: `${left + scrollX}px`, top: `${top + scrollY}px`, width: `${width}px`, height: `${height}px` });
}

/**
 * Changes the state.
 * @param {string} state - New state.
 * @returns {void}
 */
function become(state) {
  if (!current || current.state === state) return;
  current.state = state;
  tell();
}

/** Ends the live. */
export function stop() {
  if (!current) return;
  clearInterval(current.timer);
  current.player?.destroy?.();
  current.box.remove();
  current = null;
  tell();
}

/** Says when the live itself plays: until then YouTube loads it or shows an advertisement, and its time does not move. */
function watchStart() {
  const { player } = current;
  if (current.state === 'starting' && player?.getPlayerState?.() === 1 && player.getCurrentTime() > 0) become('playing');
}

/**
 * Plays a live, instead of the one before.
 * @param {{id: string, title: string}} live - Live.
 * @returns {Promise<void>} Resolves when the player is asked to start.
 */
export async function play(live) {
  stop();
  const box = Object.assign(document.createElement('div'), { className: 'lofi-video' });
  box.append(document.createElement('div'));
  document.body.append(box);
  const mine = { live, state: 'starting', box, player: null };
  current = mine;
  mine.timer = setInterval(() => {
    watchStart();
    cover(); // nothing tells that the place moved without changing size
  }, CHECK_MS);
  tell();
  cover();
  const only = (act) => (event) => current === mine && act(event); // events of a player that was replaced
  try {
    const YT = await loadApi();
    if (current !== mine) return;
    mine.player = new YT.Player(box.firstChild, {
      host: HOST, width: '100%', height: '100%', videoId: live.id, playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
      events: {
        onStateChange: only(({ data }) => {
          if (data === YT.PlayerState.PAUSED) become('paused');
          else if (data === YT.PlayerState.ENDED) become('ended');
          else if (data === YT.PlayerState.PLAYING && mine.state !== 'playing') become('starting');
        }),
        onAutoplayBlocked: only(() => become('paused')),
        onError: only(() => become('error')),
      },
    });
  } catch {
    only(() => become('error'))();
  }
}

/** Pauses the live, or goes on. */
export function toggle() {
  if (!current?.player?.playVideo) return;
  if (current.state === 'paused') current.player.playVideo();
  else current.player.pauseVideo();
}

/**
 * Gives the player its place, until the second screen closes. It only ends when no other second screen opens at once.
 * @param {HTMLElement} el - Place, shown when something is played.
 * @param {() => void} onChange - Called when what is played or its state changes.
 * @param {AbortSignal} signal - Ends it.
 * @returns {void}
 */
export function attach(el, onChange, signal) {
  [place, tell] = [el, onChange];
  const sizes = new ResizeObserver(cover);
  for (const watched of [el, el.parentElement, document.body]) sizes.observe(watched);
  window.addEventListener('resize', cover, { signal });
  signal.addEventListener('abort', () => {
    sizes.disconnect();
    if (place !== el) return;
    [place, tell] = [null, () => {}];
    setTimeout(() => place || stop());
  });
}
