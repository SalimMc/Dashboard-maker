/**
 * @file "Trends" section, for repositories, groups and profiles: how the key numbers evolve.
 *
 * Two sources are combined:
 *   - series rebuilt from past events (commits, pull requests, issues, star dates…), complete from the first build;
 *   - daily snapshots of numbers that cannot be rebuilt (followers, watchers…), stored between builds on the
 *     `data` branch of the dashboard repository (scripts/lib/snapshots.js). They start with the first build.
 *
 * Output:
 *   { day: "YYYY-MM-DD" (today's snapshot),
 *     metrics: [{ key, label, series? }] (snapshot metrics, display order; `series`: id of the rebuilt series
 *       that already charts it, so the site draws no snapshot chart for it while that series exists),
 *     snapshots: [{ day, <key>: number, … }] (previous snapshots + today's, sorted by day),
 *     weeks: ["YYYY-MM-DD", …] (first day of each period, shared by every series),
 *     series: [{ id, title, note, stacked: boolean, lines: [{ label, data: number[] }] }],
 *     daily: { days: ["YYYY-MM-DD"], cut, add, del, size, commits, opened, merged, open } (repositories and groups: one number
 *       per day, see scripts/lib/daily.js),
 *     heatmap: number[7][24] (repositories and groups: commits per weekday × hour, Monday first) }
 * The build writes `snapshots` back to history.json (scripts/build.js).
 */

import * as repo from './repo/trends.js';
import * as user from './user/trends.js';
import { mergeSnapshot } from '../lib/snapshots.js';
import { isoDay } from '../lib/time.js';

/**
 * Builds the trends section.
 * @param {object} ctx - Repository, group or user context; `ctx.history` holds the previous snapshots (may be absent).
 *   Groups use the repository part on their merged context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const kind = ctx.kind === 'user' ? user : repo;
  const now = Math.floor(Date.now() / 1000);
  const day = isoDay(now);
  const [values, rebuilt, details] = await Promise.all([kind.snapshot(ctx), kind.series(ctx, now), kind.details?.(ctx, now)]);
  return {
    day,
    metrics: kind.METRICS,
    snapshots: mergeSnapshot(ctx.history || [], { day, ...values }),
    ...rebuilt,
    ...details,
  };
}
