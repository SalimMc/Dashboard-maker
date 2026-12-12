/**
 * @file Reads a target from the browser with the public GitHub API (no token, 60 requests per hour per
 * visitor) and runs the shared detection on it. A repository costs 2 API calls (repository + file tree);
 * manifest files are downloaded from raw.githubusercontent.com, which does not count in that limit.
 * A list of repositories costs 2 calls per repository (MAX_PROBED at most); an organization's list costs 1, plus
 * 1 per repository whose sections the person opens. Recent commits use the search API, which has its own limit.
 */

import { detectProject } from '../shared/detect.js';
import { manifestPaths } from '../shared/frameworks.js';
import { isIgnoredPath } from '../shared/languages.js';
import { isGroupCandidate } from '../shared/targets.js';

const API = 'https://api.github.com';

/** Most repositories read one by one in the browser (2 calls each, of the 60 allowed per hour), so most that can be picked. */
export const MAX_PROBED = 10;

/** Pages of 100 commits read to find where a person works most (the search API allows 10 anonymous calls a minute). */
const COMMIT_PAGES = 3;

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
 * Reads several repositories and detects the type of each.
 * @param {string[]} repos - "owner/name" list.
 * @returns {Promise<{repo: string, info: object, detection: object}[]>} One entry per repository, in order.
 */
export async function probeRepos(repos) {
  if (repos.length > MAX_PROBED) {
    throw new Error(`This page reads up to ${MAX_PROBED} repositories (GitHub's anonymous limit). For more, use an organization link or write the config by hand (see the docs).`);
  }
  return Promise.all(repos.map(async (repo) => ({ repo, ...(await probeRepo(repo)) })));
}

/**
 * Lists the repositories a group made from a user or organization would contain at the next build:
 * public, not forks, not archived, not empty, most recently pushed first (the first 100).
 * @param {string} login - GitHub login.
 * @returns {Promise<{repo: string, description: string | null}[]>} Repositories.
 */
export async function probeOrgRepos(login) {
  const repos = await api(`/users/${login}/repos?type=owner&sort=pushed&per_page=100`);
  return repos.filter(isGroupCandidate).map((r) => ({ repo: r.full_name, description: r.description }));
}

/**
 * Reads the repository of each recent public commit of a person, in any account (up to 300 commits).
 * @param {string} login - GitHub login of a person.
 * @returns {Promise<object[]>} One repository per commit; what could be read when the search fails (the list of
 *   repositories then simply keeps its usual order).
 */
export async function probeCommitRepos(login) {
  const repos = [];
  try {
    for (let page = 1; page <= COMMIT_PAGES; page++) {
      const { items } = await api(`/search/commits?q=author:${login}&sort=author-date&order=desc&per_page=100&page=${page}`);
      repos.push(...items.map((c) => c.repository));
      if (items.length < 100) break;
    }
  } catch {
    // Optional information: the search limit is low and some accounts are not searchable.
  }
  return repos;
}
