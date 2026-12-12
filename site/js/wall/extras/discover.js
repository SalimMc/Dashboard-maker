/**
 * @file Extra scenes about new repositories that people like on GitHub, whatever the dashboard is about: read live, once an
 * hour, with the same public search as the rest of the screen (github.js).
 */

import { ago, esc, fmtNum } from '../../core/format.js';
import { t } from '../../core/i18n.js';
import { search } from '../github.js';
import { scene } from '../scene.js';

const DAY = 86400000;
/** Days a repository stays new. */
const NEW_DAYS = 14;
/** Minute of the hour of each search: apart from the first one, which has the most other searches. */
const [ALL_AT, LANGUAGE_AT] = [1, 3];
/** Repositories kept. */
const MAX_KEPT = 60;

/**
 * Searches of one minute.
 * @param {number} minute - Minutes since the screen opened.
 * @param {string} [language] - Main language of the dashboard: its new repositories are read too.
 * @param {number} [now] - Time (ms).
 * @returns {{kind: 'discover', limit: 'search', path: string}[]} What to read: nothing most of the time.
 */
export function discoverReads(minute, language, now = Date.now()) {
  const since = new Date(now - NEW_DAYS * DAY).toISOString().slice(0, 10);
  const find = (more = '') => [search('discover', 'repositories?sort=stars', `created:>=${since}${more}`)];
  if (minute % 60 === ALL_AT) return find();
  return minute % 60 === LANGUAGE_AT && language ? find(` language:"${language.replaceAll('"', '')}"`) : [];
}

/**
 * Adds what was just read to the repositories already known.
 * @param {object[]} known - Repositories from this function.
 * @param {object[]} items - Items of the search.
 * @returns {{repo: string, text: string, language: string | null, stars: number, created: string, avatar?: string}[]} Those that say what they are,
 *   the newest reading first.
 */
export function discovered(known, items) {
  const found = items.filter((r) => r.description && !r.fork && !r.archived).map((r) => ({
    repo: r.full_name, text: r.description, language: r.language, stars: r.stargazers_count, created: r.created_at, avatar: r.owner?.avatar_url,
  }));
  return [...found, ...known.filter((k) => !found.some((f) => f.repo === k.repo))].slice(0, MAX_KEPT);
}

/**
 * Cards of the repositories.
 * @param {{discovered: object[]}} facts - Facts (js/wall/facts.js).
 * @returns {{id: string, draw: () => string}[]} Cards.
 */
export const discoverCards = ({ discovered: list }) => list.map((r) => ({
  id: r.repo,
  draw: () => scene(t('New and popular on GitHub'), `<div class="wall-zoom wall-found"><header>${r.avatar ? `<img class="avatar" src="${esc(r.avatar)}" alt="">` : ''}<div><h3 dir="ltr"><a href="https://github.com/${esc(r.repo)}" target="_blank" rel="noopener">${esc(r.repo)}</a></h3>
    <p class="muted">${esc([`★ ${fmtNum(r.stars)}`, r.language, ago(r.created)].filter(Boolean).join(' · '))}</p></div></header><p class="found-text" dir="auto">${esc(r.text)}</p></div>`),
}));
