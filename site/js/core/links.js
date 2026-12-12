/**
 * @file Links to GitHub for files, commits, pull requests and issues, for repository and group dashboards.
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
 * URL of a file on GitHub.
 * @param {object} page - Page context (target).
 * @param {string} path - Path as found in the section data.
 * @returns {string} The URL (not escaped).
 */
export function fileUrl(page, path) {
  const { repo, rel } = fileLocation(page, path);
  return `https://github.com/${repo}/blob/HEAD/${rel.split('/').map(encodeURIComponent).join('/')}`;
}

/**
 * Link to a file on GitHub, showing its path (in a group, without the owner: "name/src/a.kt").
 * @param {object} page - Page context (target).
 * @param {string} path - Path as found in the section data.
 * @param {string} [text] - Text shown instead of the path.
 * @returns {string} HTML.
 */
export function fileLink(page, path, text) {
  const { repo, rel } = fileLocation(page, path);
  const shown = text ?? (page.target.kind === 'group' ? `${repo.split('/')[1]}/${rel}` : path);
  return `<a class="mono" href="${esc(fileUrl(page, path))}" target="_blank" rel="noopener" title="${esc(`${repo}/${rel}`)}">${esc(shown)}</a>`;
}

/**
 * URL of a commit on GitHub.
 * @param {object} page - Page context (target).
 * @param {{sha: string, repo?: string}} commit - Commit; `repo` is set in group dashboards.
 * @returns {string} The URL (not escaped).
 */
export const commitUrl = (page, commit) => `https://github.com/${commit.repo || page.target.repo}/commit/${commit.sha}`;

/**
 * URL of a pull request or an issue of a list (scripts/lib/items.js): GitHub redirects one to the other.
 * @param {object} page - Page context (target).
 * @param {{n: number, repo?: string}} item - Item; `repo` is set in group dashboards.
 * @returns {string} The URL (not escaped).
 */
export const itemUrl = (page, item) => `https://github.com/${item.repo || page.target.repo}/issues/${item.n}`;

/**
 * Link to a pull request or an issue: its number and its title, as it was written.
 * @param {object} page - Page context (target).
 * @param {{n: number, title: string, repo?: string}} item - Item.
 * @returns {string} HTML.
 */
export const itemLink = (page, item) => `<a class="grow item" href="${esc(itemUrl(page, item))}" target="_blank" rel="noopener"><span class="muted" dir="ltr">#${item.n}</span> <bdi>${esc(item.title)}</bdi></a>`;
