/**
 * @file List of the lives to pick from, in place of the feed of GitHub, or enlarged over the whole screen.
 */

import { $, esc } from '../../core/format.js';
import { t } from '../../core/i18n.js';
import { readMemory, saveMemory } from '../memory.js';
import { thumbnail } from '../videos/list.js';
import { lastLives, readLives, withKnown } from './lives.js';

const KEY = 'dashboard-lofi';

/**
 * Small button of the radio.
 * @param {string} group - Name of its data attribute.
 * @param {string} act - What it does, value of this attribute.
 * @param {string} icon - Symbol.
 * @param {string} text - What it says when it is pointed at, translated.
 * @returns {string} HTML.
 */
export const iconButton = (group, act, icon, text) => `<button type="button" class="icon-btn" data-${group}="${act}" title="${esc(text)}" aria-label="${esc(text)}">${icon}</button>`;

/**
 * Lives of the list.
 * @param {{id: string, title: string}[]} lives - Lives.
 * @param {string} [playing] - The one that is played.
 * @returns {string} HTML.
 */
export const livesHtml = (lives, playing) => lives.map(({ id, title }) => `<li><button type="button" value="${esc(id)}"${id === playing ? ' aria-current="true"' : ''}><img src="${esc(thumbnail(id))}" alt="" loading="lazy">
  <span><strong dir="auto">${esc(title)}</strong><span class="on-air">${esc(t('Live now'))}</span></span></button></li>`).join('');

/**
 * Draws the lives in a list, leaving in place those already there: the pointer or the focus may be on them.
 * @param {HTMLElement} ul - List.
 * @param {{id: string, title: string}[]} lives - Lives.
 * @param {string} [playing] - The one that is played.
 * @returns {void}
 */
function drawLives(ul, lives, playing) {
  const idOf = (li) => li.firstElementChild.value;
  for (const li of [...ul.children]) if (!lives.some((live) => live.id === idOf(li))) li.remove();
  lives.forEach((live, i) => {
    const here = ul.children[i];
    if (here && idOf(here) === live.id) return;
    const moved = [...ul.children].find((li) => idOf(li) === live.id);
    if (moved) ul.insertBefore(moved, here);
    else if (here) here.insertAdjacentHTML('beforebegin', livesHtml([live], playing));
    else ul.insertAdjacentHTML('beforeend', livesHtml([live], playing));
  });
}

/**
 * Opens the list. The lives found last time show at once, while YouTube says which ones are on air now.
 * @param {HTMLElement} side - Column of the second screen.
 * @param {{playing?: string, wide?: boolean, signal: AbortSignal, onPick: (live: object) => void, onClose: () => void}} options - Live that is
 *   played, whether the list starts enlarged, what ends it, and what to do with the choice.
 * @returns {{close: () => void, isWide: () => boolean}} Closes it; tells whether it is enlarged.
 */
export function openPicker(side, { playing, wide = false, signal, onPick, onClose }) {
  const end = new AbortController();
  const known = lastLives(readMemory(KEY), Date.now());
  let lives = [];
  $('.wall-feed', side).insertAdjacentHTML('afterend', `<section class="card lofi-list" aria-labelledby="lofi-title"><header><h2 id="lofi-title"><span aria-hidden="true">🎧</span> Lofi Girl</h2>${iconButton('list', 'size', '⤢', t('Larger'))}${iconButton('list', 'close', '✕', t('Close'))}</header><p class="muted" role="status"></p><ul></ul></section>`);
  side.classList.add('picking');
  const el = $('.lofi-list', side);
  const isWide = () => el.classList.contains('wide');
  const say = (text) => Object.assign($('p', el), { textContent: text, hidden: !text });
  const draw = (found) => {
    lives = found;
    drawLives($('ul', el), lives, playing);
  };
  const save = (found, at) => saveMemory(KEY, { lives: found, at }, ['lives', 'at']);
  const resize = (larger) => {
    el.classList.toggle('wide', larger);
    for (const other of [...side.children, ...side.parentElement.children]) if (other !== el && other !== side) other.inert = larger; // under the shade
    const text = larger ? t('Smaller') : t('Larger');
    Object.assign($('[data-list=size]', el), { textContent: larger ? '⤡' : '⤢', title: text, ariaLabel: text });
  };
  const close = () => {
    if (end.signal.aborted) return;
    end.abort();
    resize(false);
    el.remove();
    side.classList.remove('picking');
    onClose();
  };
  el.addEventListener('click', ({ target }) => {
    const pressed = target.closest('button');
    if (!pressed) return;
    const live = lives.find((l) => l.id === pressed.value);
    if (live) onPick(live);
    if (live || pressed.dataset.list === 'close') close();
    else if (pressed.dataset.list === 'size') resize(!isWide());
  });
  document.addEventListener('keydown', ({ key }) => key === 'Escape' && close(), { signal: end.signal });
  signal.addEventListener('abort', () => end.abort(), { signal: end.signal });

  const read = async () => {
    say(t('Asking YouTube what is on air…'));
    const found = await readLives({ signal: end.signal, onFound: (some) => draw(withKnown(some, known.lives)) }).catch(() => ({ lives: [], complete: false }));
    const all = found.complete ? found.lives : withKnown(found.lives, known.lives); // what was not asked about may still be on air
    if (found.lives.length) save(all, found.complete ? Date.now() : 0);
    if (end.signal.aborted) return;
    draw(all);
    say(found.lives.length ? '' : t('YouTube does not answer. Try again in a moment.'));
  };
  draw(known.lives);
  if (known.fresh) say('');
  else read();
  if (wide) resize(true);
  $('[data-list=close]', el).focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest' });
  return { close, isWide };
}
