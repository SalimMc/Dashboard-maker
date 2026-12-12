/**
 * @file Renderer of the "Issues" section (data: scripts/analyzers/repo/issues.js).
 */

import { lineChart } from '../core/charts.js';
import { periodLabels, perPeriod } from '../core/dates.js';
import { ago, esc } from '../core/format.js';
import { barList, card, chartBox, kpis, label, person } from '../core/ui.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context (people…).
 * @returns {void}
 */
export function render(el, data, page) {
  const c = data.counts;
  const open = data.open.map((i) => `<li><span class="muted">#${i.n}</span><a class="grow" href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.title)}</a>
    ${i.labels.map(label).join('')}${i.assignees.map((a) => person(a, page.people)).join('')}<span class="muted small">${ago(i.created)}</span></li>`).join('');
  el.innerHTML = `
    ${kpis([['Open', c.open], ['Completed', c.completed], ['Not planned', c.notPlanned], ['Median time to close', data.medianDaysToClose == null ? '—' : `${data.medianDaysToClose} days`]])}
    ${card(`Opened and closed ${perPeriod()}`, chartBox('issues-weekly'))}
    <div class="grid2">
      ${card('Open issues', `<ul class="list">${open || '<li class="empty">No open issue.</li>'}</ul>`)}
      ${card('Labels', barList(data.labels.map((l) => ({ name: l.name, value: l.total, text: `${l.open} open / ${l.total}` }))))}
    </div>`;
  lineChart('issues-weekly', periodLabels(data.weeks), [{ label: 'Opened', data: data.opened }, { label: 'Closed', data: data.closed }]);
}
