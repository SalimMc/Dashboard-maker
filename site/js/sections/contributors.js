/**
 * @file Renderer of the "Contributors" section (data: scripts/analyzers/repo/contributors.js).
 */

import { lineChart } from '../core/charts.js';
import { fmtDate, periodLabels, perPeriod } from '../core/dates.js';
import { fmtNum } from '../core/format.js';
import { card, chartBox, person, table } from '../core/ui.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context (people…).
 * @returns {void}
 */
export function render(el, data, page) {
  const rows = data.people.map((p, i) => [
    `<span class="muted">${i + 1}</span>`, person(p.login, page.people), fmtNum(p.commits),
    `<span class="plus">+${fmtNum(p.add)}</span> <span class="minus">−${fmtNum(p.del)}</span>`,
    fmtNum(p.prsMerged), fmtNum(p.prsOpened), fmtNum(p.issuesOpened), fmtDate(p.first), fmtDate(p.last),
  ]);
  el.innerHTML = `
    ${card(`Commits ${perPeriod()}`, chartBox('contributors-weekly'), 'most active people, merge commits excluded')}
    ${card('Everyone', table([{ label: '#' }, { label: 'Person' }, { label: 'Commits', num: true }, { label: 'Lines', num: true },
    { label: 'PRs merged', num: true }, { label: 'PRs opened', num: true }, { label: 'Issues opened', num: true }, { label: 'First commit', num: true },
    { label: 'Last commit', num: true }], rows), `${data.people.length} people`)}`;
  const names = (login) => page.people[login]?.name || login;
  lineChart('contributors-weekly', periodLabels(data.weekly.weeks), data.weekly.series.map((s) => ({ label: names(s.login), data: s.values })));
}
