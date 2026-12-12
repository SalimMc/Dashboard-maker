/**
 * @file Renderer of the "Projects" section of a group (data: scripts/analyzers/group/projects.js).
 */

import { ago, baseName, esc, fmtNum } from '../core/format.js';
import { t } from '../core/i18n.js';
import { typeName } from '../core/identity.js';
import { drawMetrics, metricCard } from '../core/metric-chart.js';
import { card, kpis, lineChange, link, pill, table } from '../core/ui.js';

/** Pill tone per detection confidence. */
const TONE = { high: 'ok', medium: 'info', low: 'warn' };

/**
 * Table row of one repository.
 * @param {object} r - Entry of data.repos.
 * @param {boolean} short - Show the name without the owner (all repositories share it).
 * @returns {string[]} Cell HTML.
 */
const row = (r, short) => [
  `<div class="wide">${link(r.url, short ? baseName(r.repo) : r.repo)}${r.description ? `<div class="muted small" dir="auto">${esc(r.description)}</div>` : ''}</div>`,
  pill(typeName(r.label), TONE[r.confidence] || ''), esc(r.language || '—'), fmtNum(r.commits), fmtNum(r.contributors),
  fmtNum(r.openPulls), fmtNum(r.openIssues), fmtNum(r.lines), lineChange(r.add, r.del), r.lastCommit ? ago(r.lastCommit) : '—',
];

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @returns {void}
 */
export function render(el, data) {
  const { totals, repos } = data;
  const cols = [{ label: t('Repository') }, { label: t('Type') }, { label: t('Main language') }, { label: t('Commits'), num: true }, { label: t('People'), num: true },
    { label: t('Open PRs'), num: true }, { label: t('Open issues'), num: true }, { label: t('Lines'), num: true }, { label: t('Lines changed'), num: true }, { label: t('Last commit'), num: true }];
  const skipped = data.skipped.map((s) => [esc(s.repo), esc(t(s.reason))]);
  const short = new Set(repos.map((r) => r.repo.split('/')[0])).size === 1;
  el.innerHTML = `
    ${kpis([[t('Repositories'), totals.repos], [t('Commits'), totals.commits], [t('Lines changed'), totals.add + totals.del, `\u200E+${fmtNum(totals.add)} −${fmtNum(totals.del)}`],
    [t('Contributors'), totals.contributors], [t('Open pull requests'), totals.openPulls], [t('Open issues'), totals.openIssues], [t('Stars'), totals.stars]])}
    ${card(t('Repositories'), table(cols, repos.map((r) => row(r, short))), t('most commits first'))}
    ${metricCard('projects-metrics')}
    ${skipped.length ? card(t('Not analyzed'), table([{ label: t('Repository') }, { label: t('Reason') }], skipped)) : ''}`;
  drawMetrics(el, 'projects-metrics', data.weeks, data.perRepo.map((p) => ({ ...p, label: baseName(p.repo) })));
}
