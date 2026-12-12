/**
 * @file The buddies of a person (`settings.buddies`) on the second screen: what they did on GitHub in the last days, in any public
 * repository, read live and shown as a scene. One search covers the pull requests and issues of them all; commits have to be
 * searched one person at a time, so they take turns.
 */

import { ago, baseName, esc } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { avatar, nameOf } from '../core/ui.js';
import { eventLink, KINDS, peopleOf, textOf } from './event-view.js';
import { commitEvents, itemEvents, itemKey, search } from './github.js';
import { scene } from './scene.js';

const DAY = 86400000;
/** Days of news. */
const RECENT_DAYS = 7;
/** Time during which a row stands out. */
const FRESH_MS = 15 * 60000;
/** More rows than any screen can hold: those that do not fit are hidden by the style sheet. */
const MAX_ROWS = 14;
/** Rows of a person before those of the others: somebody busy does not hide them. */
const FIRST_ROWS = 3;

/**
 * Searches of one minute: two, whatever the number of buddies.
 * @param {number} minute - Minutes since the screen opened.
 * @param {string[]} logins - Buddies.
 * @param {number} [now] - Time (ms).
 * @returns {{kind: 'buddyItems'|'buddyCommits', limit: 'search', path: string}[]} What to read.
 */
export function buddyReads(minute, logins, now = Date.now()) {
  if (!logins.length) return [];
  const since = new Date(now - RECENT_DAYS * DAY).toISOString().slice(0, 10);
  const even = minute % 2 === 0;
  const turn = Math.floor(minute / 2) * 3 + (even ? 0 : 1); // three people every two minutes
  const picked = [...new Set((even ? [turn] : [turn, turn + 1]).map((i) => logins[i % logins.length]))];
  const commits = picked.map((login) => search('buddyCommits', 'commits?sort=committer-date', `author:${login} committer-date:>=${since}`));
  return even ? [search('buddyItems', 'issues?sort=updated', `${logins.map((l) => `author:${l}`).join(' ')} updated:>=${since}`), ...commits] : commits;
}

/**
 * Events of the buddies in an answer. GitHub ignores a login that does not exist and then answers with anybody's work: only
 * that of the buddies is kept.
 * @param {'buddyItems'|'buddyCommits'} kind - What was read.
 * @param {object[]} found - Items of the search.
 * @param {string[]} logins - Buddies.
 * @param {number} [now] - Time (ms).
 * @returns {object[]} Events (github.js). An open item counts from the day it was opened: later activity can be anybody's.
 */
export function buddyEvents(kind, found, logins, now = Date.now()) {
  const known = new Set(logins.map((l) => l.toLowerCase()));
  const events = kind === 'buddyCommits' ? commitEvents(found.filter((c) => c.author)) : itemEvents(found.map((i) => (i.state === 'open' ? { ...i, updated_at: i.created_at } : i)));
  return events.filter((e) => known.has(e.login?.toLowerCase()) && Date.parse(e.time) > now - RECENT_DAYS * DAY);
}

/**
 * Rows of the scene: the commits of a person in a repository share one, a pull request or an issue only shows its last step.
 * @param {object[]} news - Events, newest first.
 * @returns {object[]} Events with `times`, how many commits the row stands for; newest first, but the fourth row of a person and the
 *   next ones come last.
 */
export function buddyRows(news) {
  const rows = new Map();
  for (const event of news) {
    const key = event.kind === 'commit' ? `${event.login} ${event.repo}` : itemKey(event);
    const row = rows.get(key);
    if (row) row.times += event.kind === 'commit' ? 1 : 0;
    else rows.set(key, { ...event, times: 1 });
  }
  const shown = new Map();
  const [first, rest] = [[], []];
  for (const row of rows.values()) {
    shown.set(row.login, (shown.get(row.login) || 0) + 1);
    (shown.get(row.login) <= FIRST_ROWS ? first : rest).push(row);
  }
  return [...first, ...rest];
}

/**
 * The scene: what is new, as many rows as fit.
 * @param {{buddies: {news: object[]} | null}} facts - Facts (facts.js).
 * @param {object} page - Page context.
 * @returns {string} HTML; empty until something is known.
 */
export function buddies({ buddies: known }, page) {
  if (!known?.news.length) return '';
  const row = (event, i) => {
    const people = peopleOf(event, page);
    const what = event.times > 1 ? count(event.times, 'commit') : textOf(event);
    return `<li style="--i:${i}"${Date.now() - Date.parse(event.time) < FRESH_MS ? ' class="fresh"' : ''}><span class="buddy-face">${avatar(event.login, people)}<i>${KINDS[event.kind][0]}</i></span>
      <div><p><b><bdi>${esc(nameOf(event.login, people))}</bdi></b> <span class="muted">${esc(what)}</span></p>${eventLink(event, page)}<span class="muted"><bdi>${esc(baseName(event.repo))}</bdi> · ${esc(ago(event.time))}</span></div></li>`;
  };
  return scene(t('News from your buddies'), `<ul class="wall-buddies">${buddyRows(known.news).slice(0, MAX_ROWS).map(row).join('')}</ul>`);
}
