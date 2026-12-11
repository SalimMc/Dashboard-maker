/**
 * @file Reads a target from the browser with the public GitHub API (no token, 60 requests per hour per
 * visitor) and runs the shared detection on it. A repository costs 2 API calls (repository + file tree);
 * manifest files are downloaded from raw.githubusercontent.com, which does not count in that limit.
 */

import { detectProject } from '../shared/detect.js';
import { manifestPaths } from '../shared/frameworks.js';
import { isIgnoredPath } from '../shared/languages.js';

const API = 'https://api.github.com';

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
 * Downloads a text file of a repository.
 * @param {string} repo - "owner/name".
 * @param {string} branch - Branch name.
 * @param {string} path - File path.
 * @returns {Promise<string>} The content, or "" when it cannot be read.
 */
async function raw(repo, branch, path) {
  const url = `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(branch)}/${path.split('/').map(encodeURIComponent).join('/')}`;
  try {
    const res = await fetch(url);
    return res.ok ? res.text() : '';
  } catch {
    return '';
  }
}

/**
 * Reads a repository and detects its type.
 * @param {string} repo - "owner/name".
 * @returns {Promise<{info: object, detection: object, truncated: boolean}>} Repository facts and detection.
 */
export async function probeRepo(repo) {
  const info = await api(`/repos/${repo}`);
  const tree = await api(`/repos/${repo}/git/trees/${encodeURIComponent(info.default_branch)}?recursive=1`);
  const paths = tree.tree.filter((e) => e.type === 'blob').map((e) => e.path);
  const wanted = manifestPaths(paths, isIgnoredPath);
  const contents = await Promise.all(wanted.map((p) => raw(repo, info.default_branch, p)));
  const manifests = Object.fromEntries(wanted.map((p, i) => [p, contents[i]]));
  return { info, detection: detectProject({ paths, manifests }), truncated: Boolean(tree.truncated) };
}

/**
 * Reads a user or organization profile.
 * @param {string} login - GitHub login.
 * @returns {Promise<{info: object}>} Profile facts.
 */
export async function probeUser(login) {
  return { info: await api(`/users/${login}`) };
}
