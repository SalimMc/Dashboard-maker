/**
 * @file Day by day series: lines, size of the code, commits and pull requests of the "Trends" section, and dated events
 * of other sections (dailyCounts()). They cover the life of the project, or its last MAX_DAYS days. Pure functions built on the series of trends.js, with days as periods.
 */

import { linesPerPeriod, openPerPeriod, periodGrid } from './trends.js';
import { unix } from './time.js';

/** Longest daily series: older projects show their last year. */
export const MAX_DAYS = 366;

const DAY = 86400;

/** Calendar days in UTC, with the interface of a period (site/js/shared/period.js). */
const DAYS = { start: (t) => Math.floor(t / DAY) * DAY, next: (start) => start + DAY };

/**
 * Sums dated amounts per day.
 * @param {{end: number}[]} days - Grid of days.
 * @param {{t: number, v?: number}[]} items - Dated items; `v` is the amount (1 when missing).
 * @returns {number[]} Total per day.
 */
export function sumPerDay(days, items) {
  const out = new Array(days.length).fill(0);
  if (!days.length) return out;
  const first = days[0].end - DAY;
  for (const { t, v = 1 } of items) {
    const i = Math.floor((t - first) / DAY);
    if (i >= 0 && i < out.length) out[i] += v;
  }
  return out;
}

/**
 * Days from the first event to now, MAX_DAYS at most.
 * @param {number[]} times - Dates of the events, unix seconds.
 * @param {number} now - Unix seconds.
 * @returns {{days: {start: string, end: number}[], cut: boolean}} Grid, and whether older events are left out.
 */
function dayGrid(times, now) {
  const first = times.reduce((a, b) => Math.min(a, b), now);
  const oldest = now - (MAX_DAYS - 1) * DAY;
  return { days: periodGrid(Math.max(first, oldest), now, DAYS, MAX_DAYS), cut: first < oldest };
}

/**
 * Counts events per day.
 * @param {Record<string, number[]>} events - Name of the series -> dates, unix seconds.
 * @param {number} now - Unix seconds.
 * @returns {Record<string, (string | number)[]>} `days` (YYYY-MM-DD) and one count per day for each series.
 */
export function dailyCounts(events, now) {
  const { days } = dayGrid(Object.values(events).flat(), now);
  const series = Object.entries(events).map(([name, times]) => [name, sumPerDay(days, times.map((t) => ({ t })))]);
  return { days: days.map((d) => d.start), ...Object.fromEntries(series) };
}

/**
 * Builds the daily series.
 * @param {{commits: object[], pulls: object[], lines: number, isSource: (path: string) => boolean}} input - Commits without
 *   merges (newest first), pull requests, lines of code today and which files they count.
 * @param {number} now - Unix seconds.
 * @returns {{days: string[], cut: boolean, add: number[], del: number[], size: number[], commits: number[], opened: number[],
 *   merged: number[], open: number[]}} One value per day; `cut`: the project is older than the series.
 */
export function dailySeries({ commits, pulls, lines, isSource }, now) {
  const times = [...commits.map((c) => c.time), ...pulls.map((p) => unix(p.created_at))];
  const { days, cut } = dayGrid(times, now);
  const dated = (list, field) => list.filter((p) => p[field]).map((p) => ({ t: unix(p[field]) }));
  return {
    days: days.map((d) => d.start), cut,
    add: sumPerDay(days, commits.map((c) => ({ t: c.time, v: c.add }))),
    del: sumPerDay(days, commits.map((c) => ({ t: c.time, v: c.del }))),
    size: linesPerPeriod(commits, days, lines, isSource),
    commits: sumPerDay(days, commits.map((c) => ({ t: c.time }))),
    opened: sumPerDay(days, dated(pulls, 'created_at')),
    merged: sumPerDay(days, dated(pulls, 'merged_at')),
    open: openPerPeriod(pulls, days),
  };
}
