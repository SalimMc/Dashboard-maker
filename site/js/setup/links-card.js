/**
 * @file Cards of the config page for the second screen of a person: their buddies, their accounts on other sites and the YouTube
 * channels they follow. Each one is a list of links, one per line (shared/link-lists.js).
 */

import { pictureOf } from '../core/identity.js';
import { $, esc } from '../core/format.js';
import { later, t } from '../core/i18n.js';
import { LINK_LISTS, parseAccount, parseChannel, PLATFORMS, readLinks } from '../shared/link-lists.js';
import { splitLinks } from './links-page.js';

/** Time without typing after which the links are read. */
const WAIT_MS = 600;

/**
 * Tag of a link that was understood.
 * @param {string} url - Link.
 * @param {string} inner - Content (HTML).
 * @returns {string} HTML.
 */
const tag = (url, inner) => `<a class="link-tag" href="${esc(url)}" target="_blank" rel="noopener">${inner}</a>`;

/** Per list: title, explanation, example, link written in the field and tag. */
const CARDS = {
  buddies: {
    title: later('Buddies'), note: later('Their new commits, pull requests and issues show up on your second screen. One GitHub profile per line.'),
    example: 'https://github.com/…', linkOf: (login) => `https://github.com/${login}`,
    view: (login) => tag(`https://github.com/${login}`, `<img src="${esc(pictureOf({ kind: 'user', login }))}" alt=""><bdi>${esc(login)}</bdi>`),
  },
  accounts: {
    title: later('My accounts'),
    note: later('Your followers, games, reputation and activity show up on your second screen. One link per line: Chess.com, Lichess, GitHub, GitLab, Stack Overflow, or the invitation of a Discord server that never expires.'),
    example: 'https://www.chess.com/member/…\nhttps://lichess.org/@/…\nhttps://stackoverflow.com/users/…', linkOf: (url) => url,
    view: (url) => {
      const { platform, id } = parseAccount(url);
      return tag(url, `<b>${esc(PLATFORMS[platform].name)}</b> <bdi>${esc(id)}</bdi>`);
    },
  },
  channels: {
    title: later('YouTube channels'), note: later('Their new videos show up on your second screen, without the Shorts. One channel per line.'),
    example: 'https://www.youtube.com/@…', linkOf: (url) => url,
    view: (url) => {
      const { id, handle } = parseChannel(url);
      return tag(url, `▶ <bdi>${esc(handle ? `@${handle}` : id)}</bdi>`);
    },
  },
};

/**
 * What is wrong with the links of a list.
 * @param {string} key - Key of LINK_LISTS.
 * @param {{values: string[], wrong: string[]}} read - From readLinks().
 * @returns {string} Message, empty when they are fine.
 */
export function linksAlert(key, { values, wrong }) {
  if (wrong.length) return t('Not recognized: {links}', { links: wrong.join(', ') });
  const { max } = LINK_LISTS[key];
  return values.length > max ? t('Up to {max} links: the next ones are left out.', { max }) : '';
}

/**
 * The cards.
 * @param {Record<string, string[]>} settings - Settings.
 * @returns {string} HTML.
 */
export const linkCards = (settings) => Object.entries(CARDS).map(([key, { title, note, example, linkOf, view }]) => `<section class="card links-card" data-list="${key}"><div class="card-head"><div><h3>${esc(t(title))}</h3>
  <p class="muted small">${esc(t(note))} ${esc(t('{max} at most. The list is public, like the rest of the configuration.', { max: LINK_LISTS[key].max }))}</p></div></div>
  <textarea rows="4" dir="ltr" spellcheck="false" placeholder="${esc(example)}" aria-label="${esc(t(title))}">${esc(settings[key].map(linkOf).join('\n'))}</textarea>
  <div class="alert" role="alert" hidden></div><div class="link-tags">${settings[key].map(view).join('')}</div></section>`).join('');

/**
 * Keeps the settings up to date with the fields.
 * @param {object} settings - Settings, changed in place.
 * @param {() => void} onChange - Called after each change.
 * @returns {void}
 */
export function wireLinkCards(settings, onChange) {
  for (const [key, { view }] of Object.entries(CARDS)) {
    const card = $(`.links-card[data-list=${key}]`);
    const [field, alert, list] = [$('textarea', card), $('.alert', card), $('.link-tags', card)];
    let timer;
    const read = () => {
      clearTimeout(timer);
      const found = readLinks(key, splitLinks(field.value));
      alert.textContent = linksAlert(key, found);
      alert.hidden = !alert.textContent;
      const values = found.values.slice(0, LINK_LISTS[key].max);
      if (values.join() === settings[key].join()) return;
      settings[key] = values;
      list.innerHTML = values.map(view).join('');
      onChange();
    };
    field.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(read, WAIT_MS);
    });
    field.addEventListener('change', read);
    list.addEventListener('error', ({ target }) => { // no picture: no such account
      target.closest('.link-tag').classList.add('missing');
      target.closest('.link-tag').title = t('Not found on GitHub');
    }, true);
  }
}
