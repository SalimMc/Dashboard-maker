/**
 * @file Renderer of the "Projects" section of a group (data: scripts/analyzers/group/projects.js).
 */

import { barChart } from '../core/charts.js';
import { periodLabels, perPeriod } from '../core/dates.js';
import { ago, esc, fmtNum } from '../core/format.js';
import { card, chartBox, kpis, link, pill, table } from '../core/ui.js';

/** Pill tone per detection confidence. */
const TONE = { high: 'ok', medium: 'info', low: 'warn' };

/**
 * Table row of one repository.
 * @param {object} r - Entry of data.repos.
 * @param {boolean} short - Show the name without the owner (all repositories share it).
 * @returns {string[]} Cell HTML.
 */
const row = (r, short) => [
  `${link(r.url, short ? r.repo.split('/')[1] : r.repo)}${r.description ? `<div class="muted small">${esc(r.description)}</div>` : ''}`,
  pill(r.label, TONE[r.confidence] || ''), esc(r.language || '—'), fmtNum(r.commits), fmtNum(r.contributors),
  fmtNum(r.openPulls), fmtNum(r.openIssues), fmtNum(r.lines), r.lastCommit ? ago(r.lastCommit) : '—',
];

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @returns {void}
 */
export function render(el, data) {
  const t = data.totals;
  const cols = [{ label: 'Repository' }, { label: 'Type' }, { label: 'Language' }, { label: 'Commits', num: true }, { label: 'People', num: true },
    { label: 'Open PRs', num: true }, { label: 'Open issues', num: true }, { label: 'Lines', num: true }, { label: 'Last commit', num: true }];
  const skipped = data.skipped.map((s) => [esc(s.repo), esc(s.reason)]);
  const short = new Set(data.repos.map((r) => r.repo.split('/')[0])).size === 1;
  el.innerHTML = `
    ${kpis([['Repositories', t.repos], ['Commits', t.commits], ['Contributors', t.contributors], ['Open pull requests', t.openPulls],
    ['Open issues', t.openIssues], ['Stars', t.stars]])}
    ${card('Repositories', table(cols, data.repos.map((r) => row(r, short))), 'most commits first')}
    ${card(`Commits ${perPeriod()}`, chartBox('projects-commits'), 'by repository')}
    ${skipped.length ? card('Not analyzed', table([{ label: 'Repository' }, { label: 'Reason' }], skipped)) : ''}`;
  barChart('projects-commits', periodLabels(data.weeks), data.perRepo.map((p) => ({ label: p.repo.split('/')[1], data: p.data })), { stacked: true });
}
