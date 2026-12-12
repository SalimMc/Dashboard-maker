/**
 * @file Renderer of the "Work" section of a profile (data: scripts/analyzers/user/work.js): what a person did in the
 * repositories of the dashboard.
 */

import { doughnut, heatmap } from '../core/charts.js';
import { fmtDate } from '../core/dates.js';
import { ago, baseName, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { commitUrl, itemLink } from '../core/links.js';
import { drawMetrics, metricCard } from '../core/metric-chart.js';
import { card, chartBox, kpis, lineChange, pill, repoTag, table } from '../core/ui.js';
import { fmtHours } from './pull-requests.js';

/**
 * Part of a total.
 * @param {number} n - Count.
 * @param {number} all - Total.
 * @returns {string} For example "42%".
 */
const share = (n, all) => `${all ? Math.round((n / all) * 100) : 0}%`;

/**
 * State of a pull request.
 * @param {{merged?: string, state: string}} p - Pull request.
 * @returns {string} HTML.
 */
const stateTag = (p) => (p.merged ? pill(t('merged'), 'ok') : p.state === 'open' ? pill(t('open'), 'info') : pill(t('closed'), 'bad'));

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const list = (items, empty) => `<ul class="list scroll">${items.map((i) => `<li>${i}</li>`).join('') || `<li class="empty">${esc(empty)}</li>`}</ul>`;
  const commits = data.recent.map((c) => `<a class="grow" href="${esc(commitUrl(page, c))}" target="_blank" rel="noopener"><bdi>${esc(c.subject)}</bdi></a>${repoTag(c.repo)}<span class="muted small">${esc(ago(c.time))}</span>`);
  const pulls = data.pulls.map((p) => `${itemLink(page, p)}${repoTag(p.repo)}${stateTag(p)}<span class="muted small">${esc(ago(p.merged || p.created))}</span>`);
  const rows = data.repos.map((r) => [repoTag(r.repo), fmtNum(r.commits), share(r.commits, r.allCommits), lineChange(r.add, r.del), fmtNum(r.prsMerged), fmtNum(r.issuesSolved), r.last ? esc(ago(r.last)) : '—']);
  el.innerHTML = `
    ${kpis([[t('Commits'), data.commits, t('{percent} of the commits of the team', { percent: share(data.commits, data.allCommits) })],
    [t('Lines changed'), data.add + data.del, `\u200E+${fmtNum(data.add)} −${fmtNum(data.del)}`],
    [t('PRs merged'), data.prsMerged, t('{n} opened', { n: fmtNum(data.prsOpened) })], [t('Median time to merge'), fmtHours(data.medianHoursToMerge)],
    [t('Issues solved'), data.issuesSolved, t('{n} opened', { n: fmtNum(data.issuesOpened) })],
    [t('Active days'), data.activeDays, data.first ? t('since {date}', { date: fmtDate(data.first) }) : ''], [t('Longest streak'), count(data.longestStreak, 'day')]])}
    ${metricCard('work-metrics')}
    ${card(t('By repository'), table([{ label: t('Repository') }, { label: t('Commits'), num: true }, { label: t('Share'), num: true }, { label: t('Lines'), num: true },
    { label: t('PRs merged'), num: true }, { label: t('Issues solved'), num: true }, { label: t('Last commit'), num: true }], rows), t('share: commits of this person among those of the repository'))}
    <div class="grid2">
      ${card(t('Languages written'), chartBox('work-languages', true), t('lines added'))}
      ${card(t('When commits are written'), heatmap(data.heatmap), t('weekday × hour, {zone}', { zone: page.settings.timezone }))}
      ${card(t('Latest commits'), list(commits, t('No commits.')))}
      ${card(t('Latest pull requests'), list(pulls, t('No pull request.')))}
    </div>`;
  drawMetrics(el, 'work-metrics', data.weeks, data.perRepo.map((p) => ({ ...p, label: baseName(p.repo) })));
  const top = data.languages.slice(0, 8);
  doughnut('work-languages', top.map((l) => l.language), top.map((l) => l.lines));
}
