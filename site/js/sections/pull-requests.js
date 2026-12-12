/**
 * @file Renderer of the "Pull requests" section (data: scripts/analyzers/repo/pull-requests.js).
 */

import { lineChart } from '../core/charts.js';
import { periodLabels, perPeriod } from '../core/dates.js';
import { ago, esc, fmtNum } from '../core/format.js';
import { barList, card, chartBox, kpis, person, pill } from '../core/ui.js';

/**
 * "3.5 h" or "2.1 days".
 * @param {number | null} hours - Duration in hours.
 * @returns {string} Formatted duration.
 */
export const fmtHours = (hours) => (hours == null ? '—' : hours < 48 ? `${hours} h` : `${Math.round((hours / 24) * 10) / 10} days`);

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context (people…).
 * @returns {void}
 */
export function render(el, data, page) {
  const c = data.counts;
  const open = data.open.map((p) => `<li><span class="muted">#${p.n}</span><a class="grow" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>
    ${p.draft ? pill('draft') : ''}${person(p.login, page.people)}<span class="muted small">${ago(p.created)}</span></li>`).join('');
  el.innerHTML = `
    ${kpis([['Open', c.open, `${fmtNum(c.draft)} drafts`], ['Merged', c.merged], ['Closed without merge', c.closedUnmerged], ['Median time to merge', fmtHours(data.medianHoursToMerge)]])}
    ${card(`Opened and merged ${perPeriod()}`, chartBox('prs-weekly'))}
    <div class="grid2">
      ${card('Open pull requests', `<ul class="list">${open || '<li class="empty">No open pull request.</li>'}</ul>`)}
      ${card('Most merged', barList(data.topMergers.map((m) => ({ name: page.people[m.login]?.name || m.login, value: m.merged }))))}
    </div>`;
  lineChart('prs-weekly', periodLabels(data.weeks), [{ label: 'Opened', data: data.opened }, { label: 'Merged', data: data.merged }]);
}
