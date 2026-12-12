/**
 * @file "Badges" section: who holds which record, and who was there for the great moments.
 *
 * Output:
 *   { live: [{ id, lowest?, ranking: [[login, value]] }] (10 people at most, the holder first; people with the same value as
 *       the first one hold it too), see scripts/lib/badges-live.js,
 *     fixed: [{ id, n?, login, t: unix }] (oldest first), see scripts/lib/badges-fixed.js,
 *     tally: [{ login, live, fixed }] (badges of each person, most first) }
 */

import { fixedBadges } from '../../lib/badges-fixed.js';
import { liveBadges } from '../../lib/badges-live.js';
import { zonedClock } from '../../lib/time.js';

const RANKED = 10;

/**
 * Counts the badges of each person; a record shared by several people counts for each of them.
 * @param {{ranking: [string, number][]}[]} live - Live badges.
 * @param {{login: string}[]} fixed - Fixed badges.
 * @returns {{login: string, live: number, fixed: number}[]} Most badges first.
 */
export function badgeTally(live, fixed) {
  const rows = new Map();
  const add = (login, kind) => {
    const row = rows.get(login) || rows.set(login, { login, live: 0, fixed: 0 }).get(login);
    row[kind]++;
  };
  for (const { ranking } of live) for (const [login, v] of ranking) if (v === ranking[0][1]) add(login, 'live');
  for (const { login } of fixed) add(login, 'fixed');
  return [...rows.values()].sort((a, b) => b.live + b.fixed - a.live - a.fixed || b.live - a.live || a.login.localeCompare(b.login));
}

/**
 * Whether the lists of every repository go back to its beginning, within the limits of the config.
 * @param {object[]} repos - Repository contexts.
 * @returns {Promise<{commits: boolean, pulls: boolean, issues: boolean}>} One answer per list.
 */
async function wholeLists(repos) {
  const each = await Promise.all(repos.map(async ({ limits, commits, pulls, issues }) => {
    const [c, p, i] = [(await commits()).length, (await pulls()).length, await issues()];
    // GitHub counts pull requests as issues: both fill limits.issues
    return { commits: c < limits.commits, pulls: p < limits.pulls, issues: i.length + p < limits.issues || i.some((x) => x.number === 1) };
  }));
  return { commits: each.every((r) => r.commits), pulls: each.every((r) => r.pulls), issues: each.every((r) => r.issues) };
}

/**
 * Builds the badges section.
 * @param {object} ctx - Repository or group context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const [all, pulls, issues] = await Promise.all([ctx.commits(), ctx.pulls(), ctx.issues()]);
  const work = { commits: all.filter((c) => !c.merge).sort((a, b) => a.time - b.time), pulls, issues };
  const whole = await wholeLists(ctx.parts?.map((p) => p.ctx) || [ctx]);
  const live = liveBadges(work, zonedClock(ctx.settings.timezone), ctx.hidden);
  const fixed = fixedBadges(work, whole).filter((b) => !ctx.hidden(b.login));
  return { live: live.map((b) => ({ ...b, ranking: b.ranking.slice(0, RANKED) })), fixed, tally: badgeTally(live, fixed) };
}
