/**
 * @file Player of a live. It is kept in <body>, over the place the second screen leaves for it: the screen is drawn again when new data
 * arrives or the theme changes, and a player that is moved or drawn again would start over. It ends with the second screen.
 */

import { ENDED, HOST, loadApi, PAUSED, PLAYING } from '../../core/youtube.js';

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

/**
 * State of a live after an event of its player. It plays when its time moves: until then YouTube loads it or shows an advertisement.
 * @param {string} state - State before.
 * @param {number} code - State of the player, as YouTube gives it.
 * @param {number} time - Time of the video (s).
 * @returns {string} State now.
 */
export function nextState(state, code, time) {
  if (code === PAUSED) return 'paused';
  if (code === ENDED) return 'ended';
  if (code === PLAYING) return time > 0 ? 'playing' : 'starting';
  return state;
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
    if (mine.state === 'starting' && mine.player?.getCurrentTime) become(nextState('starting', mine.player.getPlayerState(), mine.player.getCurrentTime()));
    cover(); // nothing tells that the place moved without changing size
  }, CHECK_MS);
  tell();
  cover();
  const only = (act) => (event) => current === mine && act(event); // events of a player that was replaced
  try {
    const YT = await loadApi();
    if (current !== mine) return;
    mine.player = new YT.Player(box.firstChild, {
      host: HOST, width: '100%', height: '100%', videoId: live.id, playerVars: { autoplay: mine.state === 'paused' ? 0 : 1, playsinline: 1, rel: 0 },
      events: {
        onReady: only(({ target }) => (mine.state === 'paused' ? target.pauseVideo() : target.playVideo())), // it may have been paused in the meantime
        onStateChange: only(({ data, target }) => become(nextState(mine.state, data, target.getCurrentTime()))),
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
  if (!current) return;
  const paused = current.state === 'paused';
  if (!current.player?.playVideo) become(paused ? 'starting' : 'paused'); // not ready yet: onReady follows this choice
  else if (paused) current.player.playVideo();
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
