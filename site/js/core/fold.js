/**
 * @file Parts of a page that can be folded. What each visitor folds is remembered in their browser.
 */

import { $$, esc, fmtNum } from './format.js';
import { t } from './i18n.js';

const KEY = 'dashboard-folded';

/**
 * Names of the parts folded by the visitor.
 * @returns {string[]} Names.
 */
function folded() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return []; // not ours
  }
}

/**
 * A part of the page under a title that folds it.
 * @param {string} name - Name of the part, unique in the site.
 * @param {string} title - Title (plain text).
 * @param {string} body - Body (HTML).
 * @param {{note?: string, card?: boolean}} [options] - Grey note next to the title, and whether the part is a card itself
 *   rather than a group of cards.
 * @returns {string} HTML; wire it with wireFolds().
 */
export const fold = (name, title, body, { note = '', card = false } = {}) => `<details class="fold${card ? ' card' : ''}" data-fold="${esc(name)}"${folded().includes(name) ? '' : ' open'}>
  <summary><h3>${esc(title)}</h3>${note ? `<span class="muted small">${esc(note)}</span>` : ''}</summary><div class="stack">${body}</div></details>`;

/** Items of a list shown at once: the others are folded. */
export const LISTED = 12;

/**
 * The first items of a list, then the others under "8 more".
 * @param {any[]} items - Items.
 * @param {(part: any[], from: number) => string} html - HTML of consecutive items, the first one having the index `from`.
 * @param {number} [listed] - Items shown at once.
 * @returns {string} HTML.
 */
export function foldRest(items, html, listed = LISTED) {
  const rest = items.slice(listed);
  return html(items.slice(0, listed), 0) + (rest.length ? `<details class="rest"><summary>${esc(t('{n} more', { n: fmtNum(rest.length) }))}</summary>${html(rest, listed)}</details>` : '');
}

/**
 * Remembers the parts that are folded and opened.
 * @param {HTMLElement} el - Element holding the folds.
 * @returns {void}
 */
export function wireFolds(el) {
  for (const part of $$('[data-fold]', el)) {
    part.addEventListener('toggle', () => {
      const others = folded().filter((name) => name !== part.dataset.fold);
      localStorage.setItem(KEY, JSON.stringify(part.open ? others : [...others, part.dataset.fold]));
    });
  }
}
