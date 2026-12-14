/**
 * @file List of the lives to pick from, in place of the feed of GitHub, or enlarged over the whole screen.
 */

import { $, $$, esc } from '../../core/format.js';
import { t } from '../../core/i18n.js';
import { readMemory, saveMemory } from '../memory.js';
import { thumbnail } from '../videos/list.js';
import { readLives, withKnown } from './lives.js';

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
export const livesHtml = (lives, playing) => lives.map(({ id, title }) => `<li><button type="button" value="${esc(id)}"${id === playing ? ' aria-current="true"' : ''}><img src="${esc(thumbnail(id))}" alt="">
  <span><strong dir="auto">${esc(title)}</strong><span class="on-air">${esc(t('Live now'))}</span></span></button></li>`).join('');

/**
 * Opens the list. The lives found last time show at once, while YouTube says which ones are on air now.
 * @param {HTMLElement} side - Column of the second screen.
 * @param {{playing?: string, signal: AbortSignal, onPick: (live: object) => void, onClose: () => void}} options - Live that is played, what
 *   ends the list, and what to do with the choice.
 * @returns {() => void} Closes it.
 */
export function openPicker(side, { playing, signal, onPick, onClose }) {
  const end = new AbortController();
  let lives = [];
  $('.wall-feed', side).insertAdjacentHTML('afterend', `<section class="card lofi-list"><header><h2>🎧 Lofi Girl</h2>${iconButton('list', 'size', '⤢', t('Larger'))}${iconButton('list', 'close', '✕', t('Close'))}</header><p class="muted" role="status"></p><ul></ul></section>`);
  side.classList.add('picking');
  const el = $('.lofi-list', side);
  const say = (text) => Object.assign($('p', el), { textContent: text, hidden: !text });
  const draw = (found) => {
    if (found.map((l) => l.id).join() === lives.map((l) => l.id).join()) return;
    lives = found;
    const focused = document.activeElement?.closest('.lofi-list li button')?.value;
    $('ul', el).innerHTML = livesHtml(lives, playing);
    $$('li button', el).find((b) => b.value === focused)?.focus();
  };
  const close = () => {
    if (end.signal.aborted) return;
    end.abort();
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
    else if (pressed.dataset.list === 'size') {
      const wide = el.classList.toggle('wide');
      Object.assign(pressed, { textContent: wide ? '⤡' : '⤢', title: wide ? t('Smaller') : t('Larger'), ariaLabel: wide ? t('Smaller') : t('Larger') });
    }
  });
  document.addEventListener('keydown', ({ key }) => key === 'Escape' && close(), { signal: end.signal });
  signal.addEventListener('abort', () => end.abort(), { signal: end.signal });

  const known = readMemory(KEY).lives || [];
  say(t('Asking YouTube what is on air…'));
  draw(known);
  readLives({ signal: end.signal, onFound: (found) => draw(withKnown(found, known)) }).catch(() => []).then((found) => {
    if (end.signal.aborted) return;
    draw(found);
    say(found.length ? '' : t('YouTube does not answer. Try again in a moment.'));
    if (found.length) saveMemory(KEY, { lives: found }, ['lives']);
  });
  $('[data-list=close]', el).focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest' });
  return close;
}
