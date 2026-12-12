/**
 * @file "Issues" section.
 *
 * Output:
 *   { counts: { open, closed, completed, notPlanned }, medianDaysToClose: number | null,
 *     weeks: [YYYY-MM-DD], opened: [number], closed: [number],
 *     labels: [{ name, color, open, total }] (10 most used),
 *     open: [{ n, title, login, assignees: [login], labels: [{ name, color }], created, url }] (newest first, 50 max) }
 */

import { median, periodSeries, unix } from '../../lib/time.js';

/**
 * Counts issues per label.
 * @param {object[]} issues - API issues.
 * @returns {{name: string, color: string, open: number, total: number}[]} Labels, most used first.
 */
export function labelCounts(issues) {
  const labels = new Map();
  for (const i of issues) {
    for (const l of i.labels || []) {
      const entry = labels.get(l.name) || labels.set(l.name, { name: l.name, color: l.color, open: 0, total: 0 }).get(l.name);
      entry.total++;
      if (i.state === 'open') entry.open++;
    }
  }
  return [...labels.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

/**
 * Builds the issues section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const issues = await ctx.issues();
  const open = issues.filter((i) => i.state === 'open');
  const closed = issues.filter((i) => i.state === 'closed');
  const created = issues.map((i) => unix(i.created_at));
  const range = created.length ? { from: Math.min(...created), to: Math.floor(Date.now() / 1000) } : {};
  const opened = periodSeries(created.map((t) => ({ t })), range, ctx.period);
  const closedSeries = periodSeries(closed.map((i) => ({ t: unix(i.closed_at) })), range, ctx.period);
  const days = median(closed.map((i) => (unix(i.closed_at) - unix(i.created_at)) / 86400));
  return {
    counts: {
      open: open.length,
      closed: closed.length,
      completed: closed.filter((i) => i.state_reason !== 'not_planned').length,
      notPlanned: closed.filter((i) => i.state_reason === 'not_planned').length,
    },
    medianDaysToClose: days == null ? null : Math.round(days * 10) / 10,
    weeks: opened.map((p) => p.start),
    opened: opened.map((p) => p.v),
    closed: closedSeries.map((p) => p.v),
    labels: labelCounts(issues).slice(0, 10),
    open: open.slice(0, 50).map((i) => ({
      n: i.number, title: i.title, login: i.login, created: i.created_at, url: i.html_url,
      assignees: (i.assignees || []).map((a) => a.login), labels: (i.labels || []).map((l) => ({ name: l.name, color: l.color })),
    })),
  };
}
