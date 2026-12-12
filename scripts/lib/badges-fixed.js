/**
 * @file Fixed badges: single moments of the past (first commit, 1,000th commit, 100th pull request…) that nobody can take
 * away. Pure functions.
 */

import { isTestPath } from '../../site/js/shared/languages.js';
import { unix } from './time.js';

/**
 * Jubilees reached by a count.
 * @param {number} total - Count.
 * @param {number[]} first - First jubilees.
 * @param {number} step - Distance between the next ones.
 * @returns {number[]} Jubilees, smallest first.
 */
export function jubilees(total, first, step) {
  const out = first.filter((n) => n <= total);
  for (let n = step * Math.ceil((first.at(-1) + 1) / step); n <= total; n += step) out.push(n);
  return out;
}

/**
 * Fixed badges of a project.
 * @param {{commits: object[], pulls: object[], issues: object[]}} work - Commits without merges, oldest first; API items, any order.
 * @param {{commits: boolean, pulls: boolean, issues: boolean}} whole - Whether each list goes back to the beginning: the
 *   first ones are unknown otherwise.
 * @returns {{id: string, n?: number, login: string, t: number}[]} Badges, oldest first; `n`: which jubilee.
 */
export function fixedBadges({ commits, pulls, issues }, whole) {
  const out = [];
  const add = (id, login, t, n) => login && out.push({ id, n, login, t });
  const oldest = (items, field) => items.filter((x) => x[field]).sort((a, b) => unix(a[field]) - unix(b[field]));
  if (whole.commits && commits.length) {
    const firstOf = (id, test) => {
      const c = commits.find(test);
      if (c) add(id, c.login, c.time);
    };
    firstOf('founder', () => true);
    firstOf('firsttest', (c) => c.files.some((f) => isTestPath(f.path)));
    firstOf('firstrevert', (c) => /^Revert\b/.test(c.subject));
    for (const n of jubilees(commits.length, [100, 500], 1000)) add('commitjubilee', commits[n - 1].login, commits[n - 1].time, n);
    const lines = jubilees(commits.reduce((n, c) => n + c.add, 0), [1000, 10000, 50000], 100000);
    let total = 0;
    for (const c of commits) {
      total += c.add;
      while (lines.length && lines[0] <= total) add('linejubilee', c.login, c.time, lines.shift());
    }
  }
  const everyHundred = (id, items) => {
    for (let n = 100; n <= items.length; n += 100) add(id, items[n - 1].login, unix(items[n - 1].created_at), n);
  };
  if (whole.pulls) {
    const [merge] = oldest(pulls, 'merged_at');
    const [funeral] = oldest(pulls.filter((p) => !p.merged_at), 'closed_at');
    if (merge) add('firstmerge', merge.login, unix(merge.merged_at));
    if (funeral) add('funeral', funeral.login, unix(funeral.closed_at));
    everyHundred('pulljubilee', oldest(pulls, 'created_at'));
  }
  if (whole.issues) {
    const list = oldest(issues, 'created_at');
    if (list.length) add('genesis', list[0].login, unix(list[0].created_at));
    everyHundred('issuejubilee', list);
  }
  return out.sort((a, b) => a.t - b.t);
}
