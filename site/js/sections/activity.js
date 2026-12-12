/**
 * @file Renderer of the "Activity" section (data: scripts/analyzers/repo/activity.js).
 */

import { barChart, heatmap, lineChart } from '../core/charts.js';
import { fmtDate, periodLabels, periodsName, perPeriod } from '../core/dates.js';
import { ago, esc, fmtNum } from '../core/format.js';
import { commitUrl } from '../core/links.js';
import { card, chartBox, kpis, person, pill } from '../core/ui.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context (people, target, settings…).
 * @returns {void}
 */
export function render(el, data, page) {
  const total = data.commits.reduce((a, b) => a + b, 0);
  const recent = data.recent.map((c) => `<li>${person(c.login, page.people)}<a class="grow" href="${esc(commitUrl(page, c))}" target="_blank" rel="noopener">${esc(c.subject)}</a>${c.repo ? pill(c.repo.split('/')[1]) : ''}
    <span class="muted small">${ago(c.time)}</span></li>`).join('');
  el.innerHTML = `
    ${kpis([['Commits', total], ['Active days', data.activeDays], [periodsName(), data.weeks.length],
    ['Busiest day', data.busiestDay ? fmtNum(data.busiestDay.commits) : '—', data.busiestDay ? fmtDate(Date.parse(data.busiestDay.day) / 1000) : '']])}
    ${card(`Commits ${perPeriod()}`, chartBox('activity-commits'), 'dated when written')}
    ${card(`Lines added and deleted ${perPeriod()}`, chartBox('activity-lines'))}
    <div class="grid2">
      ${card('When commits are written', heatmap(data.heatmap), `weekday × hour, ${page.settings.timezone}`)}
      ${card('Latest commits', `<ul class="list">${recent || '<li class="empty">No commits.</li>'}</ul>`)}
    </div>`;
  const labels = periodLabels(data.weeks);
  barChart('activity-commits', labels, [{ label: 'Commits', data: data.commits }]);
  lineChart('activity-lines', labels, [{ label: 'Added', data: data.added }, { label: 'Deleted', data: data.deleted.map((v) => -v) }], { fill: true });
}
