/**
 * @file "Pull requests" section.
 *
 * Output:
 *   { counts: { open, draft, merged, closedUnmerged }, medianHoursToMerge: number | null,
 *     weeks: [YYYY-MM-DD], opened: [number], merged: [number],
 *     open: [{ n, title, login, created, draft, url }] (newest first),
 *     topMergers: [{ login, merged }] (5 people with the most merged pull requests) }
 */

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
 * Builds the pull requests section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const pulls = (await ctx.pulls()).filter((p) => !ctx.hidden(p.login));
  const merged = pulls.filter((p) => p.merged_at);
  const open = pulls.filter((p) => p.state === 'open');
  const created = pulls.map((p) => unix(p.created_at));
  const range = created.length ? { from: Math.min(...created), to: Math.floor(Date.now() / 1000) } : {};
  const opened = periodSeries(created.map((t) => ({ t })), range, ctx.period);
  const mergedSeries = periodSeries(merged.map((p) => ({ t: unix(p.merged_at) })), range, ctx.period);

  const byMerger = new Map();
  for (const p of merged) byMerger.set(p.login, (byMerger.get(p.login) || 0) + 1);

  const h = median(hoursToMerge(pulls));
  return {
    counts: { open: open.length, draft: open.filter((p) => p.draft).length, merged: merged.length, closedUnmerged: pulls.filter((p) => p.state === 'closed' && !p.merged_at).length },
    medianHoursToMerge: h == null ? null : Math.round(h * 10) / 10,
    weeks: opened.map((p) => p.start),
    opened: opened.map((p) => p.v),
    merged: mergedSeries.map((p) => p.v),
    open: open.slice(0, 50).map((p) => ({ n: p.number, title: p.title, login: p.login, created: p.created_at, draft: Boolean(p.draft), url: p.html_url })),
    topMergers: [...byMerger].filter(([login]) => login).map(([login, n]) => ({ login, merged: n }))
      .sort((a, b) => b.merged - a.merged).slice(0, 5),
  };
}
