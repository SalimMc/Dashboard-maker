/**
 * @file "Projects" section of a group: one row per member repository, totals, and commits per period per repository.
 *
 * Output:
 *   { repos: [{ repo, url, description, language, type, label, confidence, stars, forks, commits, contributors,
 *       openPulls, openIssues, lines, lastCommit: unix | null }] (most commits first),
 *     totals: { repos, commits, contributors, openPulls, openIssues, stars },
 *     skipped: [{ repo, reason }] (members that could not be analyzed),
 *     weeks: [YYYY-MM-DD], perRepo: [{ repo, data: [number] }] (commits per period, same periods for all) }
 */

import { sourceLines } from '../repo/code.js';
import { periodSeries } from '../../lib/time.js';

/**
 * Summary of one member.
 * @param {object} ctx - Group context (for hidden()).
 * @param {{repo: string, ctx: object, detection: object}} part - Member.
 * @returns {Promise<object>} Row of `repos` (see Output), plus `logins` (Set) for the totals.
 */
export async function memberSummary(ctx, part) {
  const [commits, pulls, issues] = await Promise.all([part.ctx.commits(), part.ctx.pulls(), part.ctx.issues()]);
  const info = part.ctx.repoInfo;
  const logins = new Set(commits.map((c) => c.login).filter((l) => !ctx.hidden(l)));
  return {
    repo: part.repo, url: info.html_url, description: info.description || null, language: info.language || null,
    type: part.detection.type, label: part.detection.label, confidence: part.detection.confidence,
    stars: info.stargazers_count || 0, forks: info.forks_count || 0, commits: commits.length, contributors: logins.size,
    openPulls: pulls.filter((p) => p.state === 'open').length, openIssues: issues.filter((i) => i.state === 'open').length,
    lines: [...sourceLines(part.ctx).values()].reduce((a, b) => a + b, 0), lastCommit: commits[0]?.time ?? null, logins,
  };
}

/**
 * Builds the projects section.
 * @param {object} ctx - Group context (scripts/lib/group-context.js).
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const rows = [];
  for (const part of ctx.parts) rows.push(await memberSummary(ctx, part));
  const all = await ctx.commits();
  const range = all.length ? { from: all[all.length - 1].time, to: all[0].time } : {};
  const perRepo = await Promise.all(ctx.parts.map(async (p) => ({
    repo: p.repo, series: periodSeries((await p.ctx.commits()).map((c) => ({ t: c.time })), range, ctx.period),
  })));
  const sum = (key) => rows.reduce((n, r) => n + r[key], 0);
  return {
    repos: rows.sort((a, b) => b.commits - a.commits).map(({ logins, ...row }) => row),
    totals: {
      repos: rows.length, commits: sum('commits'), contributors: new Set(rows.flatMap((r) => [...r.logins])).size,
      openPulls: sum('openPulls'), openIssues: sum('openIssues'), stars: sum('stars'),
    },
    skipped: ctx.skipped || [],
    weeks: perRepo[0]?.series.map((p) => p.start) || [],
    perRepo: perRepo.map((p) => ({ repo: p.repo, data: p.series.map((x) => x.v) })),
  };
}
