/**
 * @file Picking repositories of a profile: the order they are listed in and the ones ticked at first.
 * Pure functions; the data comes from probe.js.
 */

/** Repositories ticked at first when the person starts picking. */
export const DEFAULT_PICKS = 5;

/**
 * Orders the repositories a person can pick, most worked on first: those with the most recent commits by that
 * person, wherever they are hosted (an organization's repository counts too), then their other repositories in
 * their original order.
 * @param {{repo: string, description: string | null}[]} own - Repositories of the profile, most recently pushed first.
 * @param {{full_name: string, description: string | null, fork: boolean, private: boolean}[]} commitRepos -
 *   Repository of each recent commit (one entry per commit); empty when unknown, as for organizations.
 * @returns {{repo: string, description: string | null, commits: number}[]} Repositories with their recent commits.
 */
export function rankRepos(own, commitRepos) {
  const all = new Map(own.map((r) => [r.repo.toLowerCase(), { ...r, commits: 0 }]));
  for (const r of commitRepos) {
    if (r.fork || r.private) continue;
    const key = r.full_name.toLowerCase();
    if (!all.has(key)) all.set(key, { repo: r.full_name, description: r.description, commits: 0 });
    all.get(key).commits++;
  }
  return [...all.values()].sort((a, b) => b.commits - a.commits); // stable: ties keep their order
}

/**
 * Repositories ticked at first: those of the current config when some are listed, otherwise the first ones.
 * @param {{repo: string}[]} ranked - Result of rankRepos().
 * @param {string[]} saved - Repositories of the current config (any case), empty when there is none.
 * @param {number} max - Most repositories that can be ticked.
 * @returns {string[]} Repository names.
 */
export function initialPicks(ranked, saved, max) {
  const names = new Set(saved.map((r) => r.toLowerCase()));
  const kept = ranked.filter((r) => names.has(r.repo.toLowerCase()));
  return (kept.length ? kept.slice(0, max) : ranked.slice(0, Math.min(DEFAULT_PICKS, max))).map((r) => r.repo);
}
