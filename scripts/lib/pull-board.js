/**
 * @file Board of the "Pull requests" section: one card per open pull request, in the column of its review state, with
 * the ones approved and merged during the current period, and who reviewed and merged what since it started.
 */

import { compactPull } from './items.js';
import { reviewEffort } from './review-effort.js';
import { readReviews } from './reviews.js';
import { unix } from './time.js';

/** Days without activity after which a pull request is stale. */
export const STALE_DAYS = 3;

/**
 * Latest state of each reviewer of a pull request, its author excluded. A comment never hides an earlier approval or
 * request for changes, and somebody asked again has to review again.
 * @param {{reviews: object[], requested: string[]}} details - From reviews.js.
 * @param {string} author - Login of the author.
 * @returns {{login: string, state: 'approved'|'changes'|'commented'|'requested'}[]} Reviewers.
 */
export function reviewersOf(details, author) {
  const states = new Map();
  for (const r of [...details.reviews].sort((a, b) => a.time - b.time)) {
    if (r.login !== author && !(r.state === 'commented' && states.has(r.login))) states.set(r.login, r.state);
  }
  for (const login of details.requested) if (login !== author) states.set(login, 'requested');
  return [...states].map(([login, state]) => ({ login, state }));
}

/**
 * Column of a pull request.
 * @param {boolean} draft - Whether it is a draft.
 * @param {{state: string}[]} reviewers - From reviewersOf().
 * @returns {'draft'|'review'|'changes'|'approved'} Column.
 */
export function columnOf(draft, reviewers) {
  if (draft) return 'draft';
  const has = (state) => reviewers.some((r) => r.state === state);
  return has('changes') ? 'changes' : has('approved') && !has('requested') ? 'approved' : 'review';
}

/**
 * Pull requests and lines per person.
 * @param {{login: string, add: number, del: number}[]} rows - One row per person and pull request.
 * @returns {{login: string, pulls: number, add: number, del: number}[]} People, most lines first.
 */
export function linesPerPerson(rows) {
  const people = new Map();
  for (const { login, add, del } of rows) {
    const p = people.get(login) || people.set(login, { login, pulls: 0, add: 0, del: 0 }).get(login);
    p.pulls++;
    p.add += add;
    p.del += del;
  }
  return [...people.values()].sort((a, b) => b.add + b.del - a.add - a.del);
}

/**
 * Cards of one repository, with who reviewed and merged since a date.
 * @param {object} ctx - Repository context.
 * @param {number} since - Start of the current period, unix seconds.
 * @param {boolean} tagged - Whether the cards carry their repository (group dashboards).
 * @returns {Promise<{known: boolean, cards: object[], reviewed: object[], merged: object[]}>} See buildBoard().
 */
async function repoBoard(ctx, since, tagged) {
  const pulls = (await ctx.pulls()).filter((p) => !ctx.hidden(p.login));
  const { known, details } = await readReviews(ctx);
  const out = { known, cards: [], reviewed: [], merged: [] };
  for (const p of pulls) {
    const d = details.get(p.number);
    const open = p.state === 'open';
    const mergedNow = p.merged_at && unix(p.merged_at) >= since;
    if (d) {
      const reviewers = new Set(d.reviews.filter((r) => r.time >= since && r.login !== p.login).map((r) => r.login));
      for (const login of reviewers) out.reviewed.push({ login, add: d.add, del: d.del });
      if (mergedNow && p.login) out.merged.push({ login: p.login, add: d.add, del: d.del });
    }
    const reviewers = d ? reviewersOf(d, p.login) : [];
    const column = columnOf(Boolean(p.draft) && open, reviewers);
    if (!open && !(mergedNow && column === 'approved')) continue;
    out.cards.push({
      ...compactPull(tagged ? { ...p, repo: ctx.repo } : p), column, updated: p.updated_at, reviewers, checks: d?.checks || null,
      labels: (p.labels || []).slice(0, 4).map((l) => ({ name: l.name, color: l.color })),
      ...(d && { add: d.add, del: d.del, files: d.files, effort: reviewEffort(d.paths, d) }),
    });
  }
  return out;
}

/**
 * Builds the board of a repository or of a group.
 * @param {object} ctx - Repository or group context.
 * @param {number} now - Unix seconds.
 * @returns {Promise<{since: number, staleDays: number, reviewsKnown: boolean, cards: object[], reviewed: object[], merged: object[]}>}
 *   The `board` of the section (scripts/analyzers/repo/pull-requests.js).
 */
export async function buildBoard(ctx, now) {
  const since = ctx.period.start(now);
  const parts = await Promise.all((ctx.parts || [{ ctx }]).map((p) => repoBoard(p.ctx, since, Boolean(ctx.parts))));
  const all = (field) => parts.flatMap((p) => p[field]);
  return {
    since, staleDays: STALE_DAYS, reviewsKnown: parts.every((p) => p.known),
    cards: all('cards').sort((a, b) => unix(a.updated) - unix(b.updated)), // longest without activity first
    reviewed: linesPerPerson(all('reviewed')), merged: linesPerPerson(all('merged')),
  };
}
