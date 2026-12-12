/**
 * @file Compact form of the pull requests and issues written in data.json, shared by the sections that list them.
 * `repo` is only there in group dashboards; links are rebuilt by the site (site/js/core/links.js).
 */

/**
 * A pull request of a list.
 * @param {object} p - API pull request with `login` (and `repo` in a group).
 * @returns {{n: number, title: string, login: string, created: string, merged?: string, repo?: string}} Compact form.
 */
export const compactPull = (p) => ({ n: p.number, title: p.title, login: p.login, created: p.created_at, merged: p.merged_at || undefined, repo: p.repo });

/**
 * An issue of a list.
 * @param {object} i - API issue (with `repo` in a group).
 * @returns {{n: number, title: string, people: string[], labels: {name: string, color: string}[], repo?: string}} Compact form;
 *   `people` are the assignees.
 */
export const compactIssue = (i) => ({
  n: i.number, title: i.title, people: (i.assignees || []).map((a) => a.login), labels: (i.labels || []).slice(0, 3).map((l) => ({ name: l.name, color: l.color })), repo: i.repo,
});

/**
 * Whether an issue was solved: closed, and not as "not planned" or duplicate.
 * @param {object} i - API issue.
 * @returns {boolean} True when it was completed.
 */
export const isSolved = (i) => i.state === 'closed' && !['not_planned', 'duplicate'].includes(i.state_reason);
