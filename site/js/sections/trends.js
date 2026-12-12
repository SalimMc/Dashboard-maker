/**
 * @file Renderer of the "Trends" section (data: scripts/analyzers/trends.js).
 *
 * Shows, in order: today's value of each snapshot metric with its change over about a month, the series rebuilt
 * from history (complete from the first build), then one chart per snapshot metric that has changed and that no
 * rebuilt series already shows.
 */

import { lineChart } from '../core/charts.js';
import { fmtDate, periodLabels } from '../core/dates.js';
import { esc, fmtNum } from '../core/format.js';
import { card, chartBox, kpis } from '../core/ui.js';

/** Changes are measured against the latest snapshot at least this many days old (or the first one). */
const CHANGE_DAYS = 30;

/**
 * Snapshot used as the reference for the changes shown under the KPIs.
 * @param {object[]} snapshots - Snapshots sorted by day, the last one being today's.
 * @returns {object | null} Reference snapshot, or null when today's is the only one.
 */
export function referenceSnapshot(snapshots) {
  if (snapshots.length < 2) return null;
  const limit = Date.parse(snapshots[snapshots.length - 1].day) - CHANGE_DAYS * 86400000;
  const older = snapshots.slice(0, -1).filter((s) => Date.parse(s.day) <= limit);
  return older.length ? older[older.length - 1] : snapshots[0];
}

/**
 * Text describing a change, such as "+3 since Nov 12, 2026".
 * @param {number | undefined} now - Today's value.
 * @param {number | undefined} before - Reference value.
 * @param {string} day - Reference day (YYYY-MM-DD).
 * @returns {string} The text, empty when a value is missing.
 */
export function changeText(now, before, day) {
  if (typeof now !== 'number' || typeof before !== 'number') return '';
  const diff = now - before;
  return `${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${fmtNum(Math.abs(diff))} since ${fmtDate(Date.parse(day) / 1000)}`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const { snapshots, metrics } = data;
  const today = snapshots[snapshots.length - 1] || {};
  const ref = referenceSnapshot(snapshots);
  const rebuilt = new Set(data.series.map((s) => s.id));
  const changing = metrics.filter((m) => !rebuilt.has(m.series) && new Set(snapshots.map((s) => s[m.key])).size > 1);
  const intro = snapshots.length < 2
    ? `History started on ${fmtDate(Date.parse(data.day) / 1000)}. A snapshot of these numbers is saved at every build, on the
      <code>data</code> branch of ${page.host?.repo ? `<code>${esc(page.host.repo)}</code>` : 'the dashboard repository'}; their charts appear from the second day.`
    : `${fmtNum(snapshots.length)} daily snapshots since ${fmtDate(Date.parse(snapshots[0].day) / 1000)}.${changing.length ? '' : ' None of these numbers has changed yet.'}`;
  el.innerHTML = `
    ${kpis(metrics.map((m) => [m.label, today[m.key] ?? 0, ref ? changeText(today[m.key], ref[m.key], ref.day) : '']))}
    <p class="muted small">${intro}</p>
    <div class="grid2">${data.series.map((s) => card(s.title, chartBox(`trends-${s.id}`), s.note)).join('')}</div>
    ${changing.length ? `<div class="grid2">${changing.map((m) => card(m.label, chartBox(`trends-snap-${m.key}`, true), 'daily snapshots')).join('')}</div>` : ''}`;
  const labels = periodLabels(data.weeks);
  for (const s of data.series) lineChart(`trends-${s.id}`, labels, s.lines, { fill: s.stacked, stacked: s.stacked });
  const days = periodLabels(snapshots.map((s) => s.day), 'day');
  for (const m of changing) lineChart(`trends-snap-${m.key}`, days, [{ label: m.label, data: snapshots.map((s) => s[m.key] ?? null) }]);
}
