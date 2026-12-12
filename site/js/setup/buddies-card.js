/**
 * @file "Buddies" card of the config page, for the dashboard of a person: the GitHub profiles whose news the second screen shows.
 */

import { pictureOf } from '../core/identity.js';
import { $, esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { MAX_BUDDIES, parseBuddies } from '../shared/settings.js';
import { splitLinks } from './links-page.js';

/** Time without typing after which the links are read. */
const WAIT_MS = 600;

/**
 * Pictures of the buddies.
 * @param {string[]} logins - Buddies.
 * @returns {string} HTML.
 */
const faces = (logins) => logins.map((login) => `<a class="buddy" href="https://github.com/${esc(login)}" target="_blank" rel="noopener"><img src="${esc(pictureOf({ kind: 'user', login }))}" alt=""><bdi>${esc(login)}</bdi></a>`).join('');

/**
 * What is wrong with the links.
 * @param {{logins: string[], wrong: string[]}} read - From parseBuddies().
 * @returns {string} Message, empty when they are fine.
 */
export function buddiesProblem({ logins, wrong }) {
  if (wrong.length) return t('Not a GitHub profile: {links}', { links: wrong.join(', ') });
  return logins.length > MAX_BUDDIES ? t('Up to {max} buddies: the next ones are left out.', { max: MAX_BUDDIES }) : '';
}

/**
 * The card.
 * @param {string[]} logins - Current buddies.
 * @returns {string} HTML.
 */
export const buddiesCard = (logins) => `<section class="card" id="buddiesCard"><div class="card-head"><div><h3>${esc(t('Buddies'))}</h3>
  <p class="muted small">${esc(t('Their new commits, pull requests and issues show up on your second screen. One GitHub profile per line, {max} at most. The list is public, like the rest of the configuration.', { max: MAX_BUDDIES }))}</p></div></div>
  <textarea id="buddies" rows="4" dir="ltr" spellcheck="false" placeholder="https://github.com/…" aria-label="${esc(t('Buddies'))}">${esc(logins.map((l) => `https://github.com/${l}`).join('\n'))}</textarea>
  <div class="alert" role="alert" hidden></div><div class="buddies">${faces(logins)}</div></section>`;

/**
 * Keeps the settings up to date with the field.
 * @param {object} settings - Settings, changed in place.
 * @param {() => void} onChange - Called after each change.
 * @returns {void}
 */
export function wireBuddies(settings, onChange) {
  const card = $('#buddiesCard');
  const [field, alert, list] = [$('textarea', card), $('.alert', card), $('.buddies', card)];
  let timer;
  const read = () => {
    clearTimeout(timer);
    const found = parseBuddies(splitLinks(field.value));
    alert.textContent = buddiesProblem(found);
    alert.hidden = !alert.textContent;
    const logins = found.logins.slice(0, MAX_BUDDIES);
    if (logins.join() === settings.buddies.join()) return;
    settings.buddies = logins;
    list.innerHTML = faces(logins);
    onChange();
  };
  field.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(read, WAIT_MS);
  });
  field.addEventListener('change', read);
  list.addEventListener('error', ({ target }) => { // no picture: no such account
    target.closest('.buddy').classList.add('missing');
    target.closest('.buddy').title = t('Not found on GitHub');
  }, true);
}
