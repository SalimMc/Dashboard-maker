/**
 * @file "Pull requests" section.
 *
 * Output:
 *   { counts: { open, draft, merged, closedUnmerged }, medianHoursToMerge: number | null,
 *     weeks: [YYYY-MM-DD], opened: [number], merged: [number],
 *     daily: { days: [YYYY-MM-DD], opened, merged } (one number per day, the last year at most),
 *     open: [{ n, title, login, created, draft, repo? }] (newest first),
 *     topMergers: [{ login, merged }] (5 people with the most merged pull requests),
 *     board: { since: unix (start of the current period), staleDays, reviewsKnown,
 *       cards: [{ n, title, login, created, merged?, repo?, column: 'draft'|'review'|'changes'|'approved', updated, checks: 'ok'|'bad'|'pending'|null,
 *         reviewers: [{ login, state }], labels: [{ name, color }], add?, del?, files?, effort?: { level, lines, folders, sensitive } }],
 *       reviewed: [{ login, pulls, add, del }], merged: [same] (since `since`) } (scripts/lib/pull-board.js) }
 */

import { dailyCounts } from '../../lib/daily.js';
import { compactPull } from '../../lib/items.js';
import { buildBoard } from '../../lib/pull-board.js';
import { median, periodSeries, unix } from '../../lib/time.js';

/**
 * Hours between opening and merging, for every merged pull request.
 * @param {object[]} pulls - API pull requests.
 * @returns {number[]} Durations in hours.
 */
export function hoursToMerge(pulls) {
  return pulls.filter((p) => p.merged_at).map((p) => (unix(p.merged_at) - unix(p.created_at)) / 3600);
}

/**
 * Median time to merge.
 * @param {object[]} pulls - API pull requests.
 * @returns {number | null} Hours with two decimals, at least 0.01 (a merge within seconds is not shown as 0); null without a merge.
 */
export function medianHoursToMerge(pulls) {
  const h = median(hoursToMerge(pulls));
  return h == null ? null : Math.max(0.01, Math.round(h * 100) / 100);
}

/**
 * Builds the pull requests section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const pulls = (await ctx.pulls()).filter((p) => !ctx.hidden(p.login));
  const merged = pulls.filter((p) => p.merged_at);
  const open = pulls.filter((p) => p.state === 'open');
  const now = Math.floor(Date.now() / 1000);
  const created = pulls.map((p) => unix(p.created_at));
  const range = created.length ? { from: Math.min(...created), to: now } : {};
  const opened = periodSeries(created.map((t) => ({ t })), range, ctx.period);
  const mergedSeries = periodSeries(merged.map((p) => ({ t: unix(p.merged_at) })), range, ctx.period);

  const byMerger = new Map();
  for (const p of merged) byMerger.set(p.login, (byMerger.get(p.login) || 0) + 1);

  return {
    counts: { open: open.length, draft: open.filter((p) => p.draft).length, merged: merged.length, closedUnmerged: pulls.filter((p) => p.state === 'closed' && !p.merged_at).length },
    medianHoursToMerge: medianHoursToMerge(pulls),
    weeks: opened.map((p) => p.start),
    opened: opened.map((p) => p.v),
    merged: mergedSeries.map((p) => p.v),
    daily: dailyCounts({ opened: created, merged: merged.map((p) => unix(p.merged_at)) }, now),
    open: open.slice(0, 50).map((p) => ({ ...compactPull(p), draft: Boolean(p.draft) })),
    topMergers: [...byMerger].filter(([login]) => login).map(([login, n]) => ({ login, merged: n }))
      .sort((a, b) => b.merged - a.merged).slice(0, 5),
    board: await buildBoard(ctx, now),
  };
}
