/**
 * @file "Issues" section.
 *
 * Output:
 *   { counts: { open, closed, completed, notPlanned }, medianDaysToClose: number | null,
 *     weeks: [YYYY-MM-DD], opened: [number], closed: [number],
 *     labels: [{ name, color, open, total }] (10 most used),
 *     daily: { days: [YYYY-MM-DD], opened, closed } (one number per day, the last year at most),
 *     open: [{ n, title, login, assignees: [login], labels: [{ name, color }], created, repo? }] (newest first, 50 max),
 *     since: unix (start of the current period),
 *     people: [{ login, assigned: [compactIssue], solved: [compactIssue] }] (most issues first; `solved` since `since`),
 *     unassigned: [compactIssue] (open issues nobody works on, oldest first, 50 max) }
 */

import { dailyCounts } from '../../lib/daily.js';
import { compactIssue, isSolved } from '../../lib/items.js';
import { median, periodSeries, unix } from '../../lib/time.js';

const LISTED = 50;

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
 * What each person has to do, and did since a date. An issue counts for each of its assignees.
 * @param {object[]} issues - API issues.
 * @param {number} since - Unix seconds.
 * @param {(login: string) => boolean} hidden - Whether to leave a person out (ctx.hidden).
 * @returns {{login: string, assigned: object[], solved: object[]}[]} People with at least one issue, most issues first.
 */
export function issuesPerPerson(issues, since, hidden) {
  const people = new Map();
  for (const i of issues) {
    const list = i.state === 'open' ? 'assigned' : isSolved(i) && unix(i.closed_at) >= since ? 'solved' : null;
    if (!list) continue;
    for (const { login } of i.assignees || []) {
      if (!hidden(login)) (people.get(login) || people.set(login, { login, assigned: [], solved: [] }).get(login))[list].push(compactIssue(i));
    }
  }
  return [...people.values()].sort((a, b) => b.assigned.length + b.solved.length - a.assigned.length - a.solved.length);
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
  const now = Math.floor(Date.now() / 1000);
  const created = issues.map((i) => unix(i.created_at));
  const range = created.length ? { from: Math.min(...created), to: now } : {};
  const opened = periodSeries(created.map((t) => ({ t })), range, ctx.period);
  const closedSeries = periodSeries(closed.map((i) => ({ t: unix(i.closed_at) })), range, ctx.period);
  const days = median(closed.map((i) => (unix(i.closed_at) - unix(i.created_at)) / 86400));
  const since = ctx.period.start(now);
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
    daily: dailyCounts({ opened: created, closed: closed.map((i) => unix(i.closed_at)) }, now),
    labels: labelCounts(issues).slice(0, 10),
    open: open.slice(0, LISTED).map((i) => ({
      n: i.number, title: i.title, login: i.login, created: i.created_at, repo: i.repo,
      assignees: (i.assignees || []).map((a) => a.login), labels: (i.labels || []).map((l) => ({ name: l.name, color: l.color })),
    })),
    since,
    people: issuesPerPerson(issues, since, ctx.hidden),
    unassigned: open.filter((i) => !i.assignees?.length).sort((a, b) => unix(a.created_at) - unix(b.created_at)).slice(0, LISTED).map(compactIssue),
  };
}
