/**
 * @file Picking repositories of a profile: the order they are listed in and the ones ticked at first.
 * Pure functions; the data comes from probe.js.
 */

import { later } from '../core/i18n.js';

/** Repositories taken at first when the person starts picking. */
export const DEFAULT_PICKS = 5;

/** Periods over which the most active repositories can be measured (0: since the beginning). */
export const ACTIVITY_SPANS = [
  { days: 30, label: later('the last month') }, { days: 90, label: later('the last 3 months') }, { days: 365, label: later('the last year') }, { days: 0, label: later('all time') },
];

/** Period measured at first. */
export const DEFAULT_SPAN = 90;

/**
 * Orders the repositories a person can pick, most worked on first: those with the most commits by that person,
 * wherever they are hosted (an organization's repository counts too), then their other repositories in their
 * original order. A commit that is also in a repository of the profile counts only there: the other one is a copy.
 * @param {{repo: string}[]} own - Repositories of the profile, most recently pushed first.
 * @param {{sha: string, repository: {full_name: string, description: string | null, fork: boolean, private: boolean}}[]} commits -
 *   Commits read; empty when unknown, as for organizations.
 * @param {number} [scale] - Commits that each entry stands for, when only a sample was read.
 * @returns {object[]} Repositories with their number of `commits`.
 */
export function rankRepos(own, commits, scale = 1) {
  const all = new Map(own.map((r) => [r.repo.toLowerCase(), { ...r, commits: 0 }]));
  const keyOf = (c) => c.repository.full_name.toLowerCase();
  const hosted = new Set(commits.filter((c) => all.has(keyOf(c))).map((c) => c.sha));
  for (const c of commits) {
    const r = c.repository;
    const key = keyOf(c);
    if (r.fork || r.private || (!all.has(key) && hosted.has(c.sha))) continue;
    if (!all.has(key)) all.set(key, { repo: r.full_name, description: r.description, commits: 0 });
    all.get(key).commits++;
  }
  return [...all.values()].map((r) => ({ ...r, commits: Math.round(r.commits * scale) })).sort((a, b) => b.commits - a.commits); // stable: ties keep their order
}

/**
 * The most active repositories: with commits first, then the most recently pushed ones.
 * @param {{repo: string}[]} ranked - Result of rankRepos().
 * @param {number} count - How many to take.
 * @returns {string[]} Repository names.
 */
export const topRepos = (ranked, count) => ranked.slice(0, count).map((r) => r.repo);

/**
 * Repositories ticked at first: those of the current config when some are listed, otherwise the most active ones.
 * @param {{repo: string}[]} ranked - Result of rankRepos().
 * @param {string[]} saved - Repositories of the current config (any case), empty when there is none.
 * @param {number} max - Most repositories that can be ticked.
 * @returns {string[]} Repository names.
 */
export function initialPicks(ranked, saved, max) {
  const names = new Set(saved.map((r) => r.toLowerCase()));
  const kept = ranked.filter((r) => names.has(r.repo.toLowerCase()));
  return kept.length ? topRepos(kept, max) : topRepos(ranked, Math.min(DEFAULT_PICKS, max));
}

/**
 * Result pages to read to count commits: all of them when there are few, otherwise pages spread over the results,
 * so that the count stands for the whole period and not only for its last days.
 * @param {number} total - Commits found.
 * @param {number} most - Most pages to read.
 * @returns {number[]} Page numbers (100 commits each), the first one included.
 */
export function samplePages(total, most) {
  const pages = Math.ceil(Math.min(total, 1000) / 100); // GitHub's search only gives the first 1000 results
  if (pages <= most) return Array.from({ length: Math.max(1, pages) }, (_, i) => i + 1);
  return Array.from({ length: most }, (_, i) => 1 + Math.round((i * (pages - 1)) / (most - 1)));
}
