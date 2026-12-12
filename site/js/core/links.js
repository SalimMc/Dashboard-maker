/**
 * @file Links to GitHub for files and commits, for repository and group dashboards.
 *
 * In a group, file paths start with their repository ("owner/name/src/a.kt", see scripts/lib/group-context.js)
 * and commits carry `repo`; in a repository dashboard (or a per-repository tab), page.target.repo is used.
 */

import { esc } from './format.js';

/**
 * Repository and path inside it for a file shown on the page.
 * @param {object} page - Page context (target).
 * @param {string} path - Path as found in the section data.
 * @returns {{repo: string, rel: string}} "owner/name" and the path relative to it.
 */
export function fileLocation(page, path) {
  if (page.target.kind !== 'group') return { repo: page.target.repo, rel: path };
  const [owner, name, ...rest] = path.split('/');
  return { repo: `${owner}/${name}`, rel: rest.join('/') };
}

/**
 * Link to a file on GitHub, showing its path (in a group, without the owner: "name/src/a.kt").
 * @param {object} page - Page context (target).
 * @param {string} path - Path as found in the section data.
 * @returns {string} HTML.
 */
export function fileLink(page, path) {
  const { repo, rel } = fileLocation(page, path);
  const shown = page.target.kind === 'group' ? `${repo.split('/')[1]}/${rel}` : path;
  return `<a class="mono" href="https://github.com/${esc(repo)}/blob/HEAD/${esc(rel)}" target="_blank" rel="noopener" title="${esc(repo)}">${esc(shown)}</a>`;
}

/**
 * URL of a commit on GitHub.
 * @param {object} page - Page context (target).
 * @param {{sha: string, repo?: string}} commit - Commit; `repo` is set in group dashboards.
 * @returns {string} The URL (not escaped).
 */
export const commitUrl = (page, commit) => `https://github.com/${commit.repo || page.target.repo}/commit/${commit.sha}`;
