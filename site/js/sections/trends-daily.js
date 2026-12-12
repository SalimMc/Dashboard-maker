/**
 * @file Day by day charts of the "Trends" section and the rhythm of the team (data: scripts/lib/daily.js).
 */

import { heatmap, LEGEND_BELOW, lineChart } from '../core/charts.js';
import { periodLabels } from '../core/dates.js';
import { css } from '../core/format.js';
import { t } from '../core/i18n.js';
import { card, chartBox } from '../core/ui.js';

/**
 * The charts: id, title, note and lines ({ label, field of the daily data, color token }).
 * @returns {{id: string, title: string, note: string, fill?: boolean, lines: {label: string, field: string, color: string}[]}[]} Charts in display order.
 */
const charts = () => [
  { id: 'lines', title: t('Lines added and deleted per day'), note: t('whole team, every file of the default branch'), lines: [{ label: t('Added'), field: 'add', color: '--ok' }, { label: t('Deleted'), field: 'del', color: '--bad' }] },
  { id: 'size', title: t('Size of the code'), note: t('lines of source files, at the end of each day'), fill: true, lines: [{ label: t('Lines'), field: 'size', color: '--accent' }] },
  { id: 'commits', title: t('Commits per day'), note: t('merge commits excluded'), lines: [{ label: t('Commits'), field: 'commits', color: '--cat-1' }] },
  { id: 'pulls', title: t('Pull requests opened and merged per day'), note: '', lines: [{ label: t('Opened'), field: 'opened', color: '--cat-1' }, { label: t('Merged'), field: 'merged', color: '--ok' }] },
  { id: 'open', title: t('Pull requests open at the same time'), note: t('drafts included, at the end of each day'), fill: true, lines: [{ label: t('Open PRs'), field: 'open', color: '--accent' }] },
];

/**
 * Cards of the day by day charts; draw them with drawDaily().
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {string} HTML; empty for the sections without daily data (profiles).
 */
export function dailyCards(data, page) {
  if (!data.daily) return '';
  const notes = (note) => [note, data.daily.cut && t('last 12 months')].filter(Boolean).join(' · ');
  return `${charts().map((c) => card(c.title, chartBox(`daily-${c.id}`), notes(c.note))).join('')}
    ${card(t('When the team commits'), heatmap(data.heatmap), t('weekday × hour, {zone}', { zone: page.settings.timezone }))}`;
}

/**
 * Draws the day by day charts.
 * @param {object} data - Section data.
 * @returns {void}
 */
export function drawDaily(data) {
  if (!data.daily) return;
  const days = periodLabels(data.daily.days, 'day');
  for (const c of charts()) lineChart(`daily-${c.id}`, days, c.lines.map((l) => ({ label: l.label, data: data.daily[l.field], color: css(l.color) })), { fill: Boolean(c.fill), legend: LEGEND_BELOW });
}
