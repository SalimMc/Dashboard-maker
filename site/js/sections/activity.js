/**
 * @file Renderer of the "Activity" section (data: scripts/analyzers/repo/activity.js): one period at a time
 * (activity-period.js), then the whole history.
 */

import { barChart, heatmap, lineChart } from '../core/charts.js';
import { fmtDate, periodLabels, periodsName, perPeriod } from '../core/dates.js';
import { ago, css, esc } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { commitUrl } from '../core/links.js';
import { card, chartBox, kpis, person, repoTag } from '../core/ui.js';
import { renderPeriods } from './activity-period.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context (people, target, settings…).
 * @returns {void}
 */
export function render(el, data, page) {
  const total = data.commits.reduce((a, b) => a + b, 0);
  const recent = data.recent.map((c) => `<li>${person(c.login, page.people)}<a class="grow" href="${esc(commitUrl(page, c))}" target="_blank" rel="noopener"><bdi>${esc(c.subject)}</bdi></a>${repoTag(c.repo)}
    <span class="muted small">${esc(ago(c.time))}</span></li>`).join('');
  const busiest = data.busiestDay;
  el.innerHTML = `
    <div id="activity-period" class="stack"></div>
    <h2 class="part">${esc(t('Since the beginning'))}</h2>
    ${kpis([[t('Commits'), total], [t('Active days'), data.activeDays], [periodsName(), data.weeks.length],
    [t('Busiest day'), busiest ? count(busiest.commits, 'commit') : '—', busiest ? fmtDate(Date.parse(busiest.day) / 1000) : '']])}
    ${card(perPeriod('Commits'), chartBox('activity-commits'), t('dated when written'))}
    ${card(perPeriod('Lines added and deleted'), chartBox('activity-lines'))}
    <div class="grid2">
      ${card(t('When commits are written'), heatmap(data.heatmap), t('weekday × hour, {zone}', { zone: page.settings.timezone }))}
      ${card(t('Latest commits'), `<ul class="list scroll">${recent || `<li class="empty">${esc(t('No commits.'))}</li>`}</ul>`)}
    </div>`;
  renderPeriods(el.querySelector('#activity-period'), data, page);
  const labels = periodLabels(data.weeks);
  barChart('activity-commits', labels, [{ label: t('Commits'), data: data.commits }]);
  lineChart('activity-lines', labels, [{ label: t('Added'), data: data.added, color: css('--ok') }, { label: t('Deleted'), data: data.deleted.map((v) => -v), color: css('--bad') }], { fill: true });
}
