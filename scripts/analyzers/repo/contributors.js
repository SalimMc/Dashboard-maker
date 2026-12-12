/**
 * @file "Contributors" section: what each person did, and the commits per period of the most active people.
 *
 * Output:
 *   { people: [{ login, name, avatar, url, commits, add, del, first: unix, last: unix, prsOpened, prsMerged,
 *                issuesOpened }] (most commits first),
 *     weekly: { weeks: [YYYY-MM-DD], series: [{ login, values: [number] }] } (top 8 people) }
 * Merge commits are left out of the counts: they carry no work of their own.
 */

import { periodSeries } from '../../lib/time.js';

const TOP = 8;

/**
 * Sums commits, lines, pull requests and issues per person.
 * @param {object[]} commits - Commits with `login` (context.commits()).
 * @param {object[]} pulls - Pull requests with `login`.
 * @param {object[]} issues - Issues with `login`.
 * @returns {Map<string, object>} login -> totals.
 */
export function totalsByPerson(commits, pulls, issues) {
  const rows = new Map();
  const row = (login) => rows.get(login) || rows.set(login, { login, commits: 0, add: 0, del: 0, first: null, last: null, prsOpened: 0, prsMerged: 0, issuesOpened: 0 }).get(login);
  for (const c of commits) {
    if (c.merge) continue;
    const r = row(c.login);
    r.commits++;
    r.add += c.add;
    r.del += c.del;
    r.first = r.first == null ? c.time : Math.min(r.first, c.time);
    r.last = r.last == null ? c.time : Math.max(r.last, c.time);
  }
  for (const p of pulls) {
    if (!p.login) continue;
    row(p.login).prsOpened++;
    if (p.merged_at) row(p.login).prsMerged++;
  }
  for (const i of issues) if (i.login) row(i.login).issuesOpened++;
  return rows;
}

/**
 * Builds the contributors section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const [commits, pulls, issues] = await Promise.all([ctx.commits(), ctx.pulls(), ctx.issues()]);
  const people = [...totalsByPerson(commits, pulls, issues).values()]
    .filter((r) => !ctx.hidden(r.login))
    .map((r) => ({ ...r, name: ctx.people[r.login]?.name || r.login, avatar: ctx.people[r.login]?.avatar || null, url: ctx.people[r.login]?.url || null }))
    .sort((a, b) => b.commits - a.commits || b.prsMerged - a.prsMerged || a.login.localeCompare(b.login));

  const own = commits.filter((c) => !c.merge);
  const range = own.length ? { from: own[own.length - 1].time, to: own[0].time } : {};
  const top = people.slice(0, TOP).filter((p) => p.commits > 0);
  const series = top.map((p) => ({
    login: p.login,
    values: periodSeries(own.filter((c) => c.login === p.login).map((c) => ({ t: c.time })), range, ctx.period).map((p) => p.v),
  }));
  const weeks = periodSeries([], range, ctx.period).map((p) => p.start);
  return { people, weekly: { weeks, series } };
}
