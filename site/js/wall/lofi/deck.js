/**
 * @file Bottom corner of the second screen: the focus timer, and the lofi radio. A button opens the lives (picker.js); the one that is picked
 * plays there, above the timer.
 */

import { $, $$ } from '../../core/format.js';
import { t } from '../../core/i18n.js';
import { focusHtml } from '../focus.js';
import { iconButton, openPicker } from './picker.js';
import { attach, cover, play, playing, stop, toggle } from './player.js';

/**
 * The corner.
 * @returns {string} HTML; wire it with wireLofi(), and its timer with wireFocus().
 */
export function deckHtml() {
  const button = (...what) => iconButton('lofi', ...what);
  return `<section class="deck"><div class="deck-screen"></div><div class="deck-bar">${focusHtml()}<button type="button" class="lofi-open" data-lofi="list"><span>🎧</span>Lofi</button>
    <div class="lofi-now"><strong dir="auto"></strong><span role="status"></span></div>${button('toggle', '❚❚', t('Pause'))}${button('list', '☰', t('Pick another live'))}${button('stop', '✕', t('Stop the music'))}</div></section>`;
}

/**
 * Wires the corner.
 * @param {HTMLElement} wall - Second screen.
 * @param {AbortSignal} signal - Ends it.
 * @returns {void}
 */
export function wireLofi(wall, signal) {
  const deck = $('.deck', wall);
  let close = null;
  const draw = () => {
    const { live, state } = playing() || {};
    deck.classList.toggle('playing', Boolean(live));
    if (!live) return;
    deck.dataset.state = state;
    $('strong', $('.lofi-now', deck)).textContent = live.title;
    $('[role=status]', deck).textContent = {
      starting: t('Starting, maybe after an ad…'), playing: t('Live now'), paused: t('Paused'), ended: t('This live is over: pick another one.'), error: t('This live cannot be played: pick another one.'),
    }[state];
    const text = state === 'paused' ? t('Play') : t('Pause');
    Object.assign($('[data-lofi=toggle]', deck), { textContent: state === 'paused' ? '▶' : '❚❚', title: text, ariaLabel: text, disabled: ['ended', 'error'].includes(state) });
  };
  const list = () => {
    if (close) {
      close();
      return;
    }
    close = openPicker($('.wall-side', wall), {
      playing: playing()?.live.id, signal, onPick: (live) => live.id !== playing()?.live.id && play(live),
      onClose: () => {
        close = null;
        cover();
        deck.scrollIntoView({ block: 'nearest' }); // on a phone, the page is longer than the screen
        $$('[data-lofi=list]', deck).find((b) => b.offsetParent)?.focus({ preventScroll: true });
      },
    });
  };
  deck.addEventListener('click', ({ target }) => ({ list, toggle, stop })[target.closest('[data-lofi]')?.dataset.lofi]?.());
  attach($('.deck-screen', deck), draw, signal);
  draw();
}
