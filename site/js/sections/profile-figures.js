/**
 * @file The big numbers of a Profile page: shown in the banner of the "Profile" section, or on top of "Work" without it.
 */

import { fmtDate } from '../core/dates.js';
import { esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { fmtHours } from './pull-requests.js';

/**
 * Part of a total.
 * @param {number} n - Count.
 * @param {number} all - Total.
 * @returns {string} For example "42%".
 */
export const share = (n, all) => `${all ? Math.round((n / all) * 100) : 0}%`;

/**
 * A row of big numbers.
 * @param {[string, string | number, string?][]} items - [label, value, note].
 * @returns {string} HTML.
 */
export const figures = (items) => `<dl class="figures">${items.map(([name, value, note]) => `<div><dt>${esc(name)}</dt><dd>${esc(typeof value === 'number' ? fmtNum(value) : value)}</dd>${note ? `<p>${esc(note)}</p>` : ''}</div>`).join('')}</dl>`;

/**
 * Numbers of the work of a person.
 * @param {object} data - Data of the "Work" section.
 * @returns {string} HTML.
 */
export const workFigures = (data) => figures([
  [t('Commits'), data.commits, t('{percent} of the commits of the team', { percent: share(data.commits, data.allCommits) })],
  [t('Lines changed'), data.add + data.del, `\u200E+${fmtNum(data.add)} −${fmtNum(data.del)}`],
  [t('PRs merged'), data.prsMerged, data.medianHoursToMerge == null ? '' : t('median time: {time}', { time: fmtHours(data.medianHoursToMerge) })],
  [t('Issues solved'), data.issuesSolved, t('{n} opened', { n: fmtNum(data.issuesOpened) })],
  [t('Active days'), data.activeDays, data.first ? t('since {date}', { date: fmtDate(data.first) }) : ''],
  [t('Longest streak'), count(data.longestStreak, 'day')],
]);
