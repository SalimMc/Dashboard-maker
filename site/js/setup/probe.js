/**
 * @file Reads a target from the browser with the public GitHub API (no token, 60 requests per hour per
 * visitor) and runs the shared detection on it. A repository costs 2 API calls (repository + file tree);
 * manifest files are downloaded from raw.githubusercontent.com, which does not count in that limit.
 * A list of repositories costs 2 calls per repository (MAX_PROBED at most); the repositories of an account cost 1,
 * plus 1 per repository whose sections are shown. Commits are counted with the search API, which has its own limit.
 */

import { detectProject } from '../shared/detect.js';
import { manifestPaths } from '../shared/frameworks.js';
import { isIgnoredPath } from '../shared/languages.js';
import { isGroupCandidate } from '../shared/targets.js';
import { samplePages } from './ranking.js';

const API = 'https://api.github.com';

/** Most repositories read one by one in the browser (2 calls each, of the 60 allowed per hour), so most that can be picked. */
export const MAX_PROBED = 10;

/** Most pages of 100 commits read to find where a person works most (the search API allows 10 anonymous calls a minute). */
const COMMIT_PAGES = 4;

/**
 * GET a GitHub API path and parse the JSON, with readable errors.
 * @param {string} path - API path such as "/repos/o/r".
 * @returns {Promise<any>} The JSON body.
 */
async function api(path) {
  const res = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } });
  if (res.status === 404) throw new Error('Not found on GitHub. Is it public and spelled right?');
  if (res.status === 403 || res.status === 429) throw new Error('GitHub limits anonymous requests to 60 per hour. Wait a bit, or type the config by hand (see the docs).');
  if (!res.ok) throw new Error(`GitHub answered ${res.status}.`);
  return res.json();
}

/**
 * Downloads a text file of a repository, from its default branch.
 * @param {string} repo - "owner/name".
 * @param {string} path - File path.
 * @returns {Promise<string>} The content, or "" when it cannot be read.
 */
async function raw(repo, path) {
  const url = `https://raw.githubusercontent.com/${repo}/HEAD/${path.split('/').map(encodeURIComponent).join('/')}`;
  try {
    const res = await fetch(url);
    return res.ok ? res.text() : '';
  } catch {
    return '';
  }
}

/**
 * Detects the type of a repository from the files of its default branch (1 API call).
 * @param {string} repo - "owner/name".
 * @returns {Promise<{detection: object, truncated: boolean}>} Detection, and whether the file list was cut by GitHub.
 */
export async function detectRepo(repo) {
  const tree = await api(`/repos/${repo}/git/trees/HEAD?recursive=1`);
  const paths = tree.tree.filter((e) => e.type === 'blob').map((e) => e.path);
  const wanted = manifestPaths(paths, isIgnoredPath);
  const contents = await Promise.all(wanted.map((p) => raw(repo, p)));
  const manifests = Object.fromEntries(wanted.map((p, i) => [p, contents[i]]));
  return { detection: detectProject({ paths, manifests }), truncated: Boolean(tree.truncated) };
}

/**
 * Reads a repository and detects its type.
 * @param {string} repo - "owner/name".
 * @returns {Promise<{info: object, detection: object, truncated: boolean}>} Repository facts and detection.
 */
export async function probeRepo(repo) {
  const info = await api(`/repos/${repo}`);
  return { info, ...(await detectRepo(repo)) };
}

/**
 * Reads a user or organization profile.
 * @param {string} login - GitHub login.
 * @returns {Promise<{info: object}>} Profile facts.
 */
export async function probeUser(login) {
  return { info: await api(`/users/${login}`) };
}

/**
 * The facts shown about a repository.
 * @param {object} r - Repository from the API.
 * @returns {{repo: string, description: string | null, language: string | null, pushed: string}} Facts.
 */
const rowOf = (r) => ({ repo: r.full_name, description: r.description, language: r.language, pushed: r.pushed_at });

/**
 * Reads several repositories and detects the type of each.
 * @param {string[]} repos - "owner/name" list.
 * @returns {Promise<{row: object, detection: object}[]>} One entry per repository, in order.
 */
export async function probeRepos(repos) {
  if (repos.length > MAX_PROBED) {
    throw new Error(`This page reads up to ${MAX_PROBED} repositories (GitHub's anonymous limit). For more, use an organization link or write the config by hand (see the docs).`);
  }
  return Promise.all(repos.map(async (repo) => {
    const { info, detection } = await probeRepo(repo);
    return { row: rowOf(info), detection };
  }));
}

/**
 * Lists the repositories a group made from a user or organization would contain at the next build:
 * public, not forks, not archived, not empty, most recently pushed first (the first 100).
 * @param {string} login - GitHub login.
 * @returns {Promise<object[]>} Repositories (rowOf()).
 */
export async function probeOrgRepos(login) {
  const repos = await api(`/users/${login}/repos?type=owner&sort=pushed&per_page=100`);
  return repos.filter(isGroupCandidate).map(rowOf);
}

const counted = new Map(); // answers of probeCommits(): the search limit is low

/**
 * Finds where a person commits, in any account: their public commits over a period, or a sample spread over the
 * period when there are many.
 * @param {string} login - GitHub login of a person.
 * @param {number} days - Length of the period, up to now; 0 for all time.
 * @returns {Promise<{commits: object[], scale: number} | null>} The commits read, and how many each one stands
 *   for; null when the search did not answer.
 */
export async function probeCommits(login, days) {
  const since = days ? `+author-date:>=${new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)}` : '';
  const search = (page) => api(`/search/commits?q=author:${login}${since}&sort=author-date&order=desc&per_page=100&page=${page}`);
  const key = `${login}${since}`;
  if (counted.has(key)) return counted.get(key);
  try {
    const first = await search(1);
    const others = await Promise.all(samplePages(first.total_count, COMMIT_PAGES).slice(1).map(search));
    const commits = [first, ...others].flatMap((r) => r.items);
    counted.set(key, { commits, scale: Math.max(1, first.total_count / (commits.length || 1)) });
    return counted.get(key);
  } catch {
    return null; // optional information: some accounts are not searchable either
  }
}
