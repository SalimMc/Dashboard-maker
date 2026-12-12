/**
 * @file Tests of the "Profile" page of a group made from an account: which sections it has, what it replaces, the work of
 * a person in the repositories, and its tab.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, languagesWritten } from '../scripts/analyzers/user/work.js';
import { runGroupSections } from '../scripts/lib/group.js';
import { onPage, resolveHash, tabLinks } from '../site/js/dashboard/tabs.js';
import { normalizeConfig } from '../site/js/shared/config.js';
import { createPeriod } from '../site/js/shared/period.js';
import { PROFILE_SECTIONS, profileSectionsFor } from '../site/js/shared/sections.js';

const NOW = Date.parse('2026-12-11T12:00:00Z') / 1000;
const commit = (repo, login, day, add, merge = false) => ({
  repo, login, merge, add, del: 1, sha: 'a', subject: 'Add', time: Date.parse(`${day}T10:00:00Z`) / 1000, files: [{ path: `${repo}/a.js`, add, del: 1 }, { path: `${repo}/pic.png`, add: 0, del: 0 }],
});
const pull = { number: 1, title: 'A', login: 'Ann', repo: 'o/a', state: 'closed', created_at: '2026-12-08T00:00:00Z', merged_at: '2026-12-08T03:00:00Z', closed_at: '2026-12-08T03:00:00Z' };
const period = createPeriod({ period: 'week', weekStart: 'monday' });

/**
 * Group of two repositories where Ann works with Bob.
 * @param {object} gh - GitHub client.
 * @returns {object} Group context, without members of its own.
 */
const groupWith = (gh) => ({
  gh, period, settings: { timezone: 'UTC' }, parts: [{ repo: 'o/a' }, { repo: 'o/b' }, { repo: 'o/c' }], hidden: () => false,
  commits: async () => [commit('o/a', 'Ann', '2026-12-09', 10), commit('o/a', 'Ann', '2026-12-08', 5), commit('o/b', 'bob', '2026-12-08', 70), commit('o/b', 'Ann', '2026-12-01', 2), commit('o/b', 'Ann', '2026-12-01', 0, true)],
  pulls: async () => [pull, { ...pull, login: 'bob', repo: 'o/c' }], issues: async () => [],
});

test('the work of a person counts only theirs, in each repository', async () => {
  const data = await analyze({ login: 'ann', group: groupWith(), settings: { timezone: 'UTC' } }, null, NOW);
  assert.deepEqual([data.commits, data.merges, data.add, data.prsMerged, data.allCommits, data.activeDays, data.longestStreak, data.medianHoursToMerge], [3, 1, 17, 1, 4, 3, 2, 3]);
  assert.deepEqual(data.repos.map((r) => [r.repo, r.commits, r.allCommits]), [['o/a', 2, 2], ['o/b', 1, 2]]);
  assert.deepEqual(data.perRepo[0].commits.slice(-2), [0, 2]);
  assert.equal(data.perRepo[0].commits.length, data.weeks.length);
  assert.deepEqual([data.recent.length, data.pulls.length, data.login], [3, 1, undefined]);
  const nobody = await analyze({ login: 'zoe', group: groupWith(), settings: { timezone: 'UTC' } }, null, NOW);
  assert.deepEqual([nobody.commits, nobody.merges, nobody.prsMerged, nobody.repos, nobody.medianHoursToMerge], [0, 0, 0, [], null]);
});

test('the languages written come from the lines added in source files', () => {
  assert.deepEqual(languagesWritten([commit('o/a', 'ann', '2026-12-09', 10)]), [{ language: 'JavaScript', lines: 10 }]);
});

test('the dashboard of a person shows their work instead of the contributors', async () => {
  const config = (extra) => ({ ...normalizeConfig({ target: { kind: 'group', repos: ['o/a'] }, sections: ['contributors'], settings: { account: 'ann' }, ...extra }).config });
  const idsFor = async (type, extra = { profileSections: ['profile', 'work'] }) => {
    const gh = { rest: async (path) => { if (!type) throw new Error('Not found'); return path.includes('/repos') ? [] : { login: 'ann', type }; } };
    const group = { ...groupWith(gh), parts: [], ids: undefined, people: {} };
    return (await runGroupSections(config(extra), group, () => {})).map((s) => [s.id, s.tab, Boolean(s.error)]);
  };
  assert.deepEqual(await idsFor('User'), [['profile', 'profile', false], ['work', 'profile', false]]);
  assert.deepEqual(await idsFor('Organization'), [['profile', 'profile', false], ['contributors', undefined, false]]);
  assert.deepEqual(await idsFor(null), [['profile', 'profile', true], ['contributors', undefined, false]]); // the repositories are still shown
  assert.deepEqual(await idsFor('User', { profileSections: [] }), []);
  assert.deepEqual(await idsFor('User', { settings: {} }), [['contributors', undefined, false]]); // not about an account
});

test('organizations have no work of their own, and the config keeps the choice', () => {
  assert.deepEqual(profileSectionsFor('User'), PROFILE_SECTIONS);
  assert.ok(!profileSectionsFor('Organization').includes('work'));
  const read = (profileSections) => normalizeConfig({ target: { kind: 'group', repos: ['o/a'] }, profileSections });
  assert.deepEqual(read(['work', 'profile']).config.profileSections, ['work', 'profile']);
  assert.ok(!read(['code']).ok);
});

test('the profile sections are one tab', () => {
  const sections = [{ id: 'profile', title: 'Profile', tab: 'profile' }, { id: 'work', title: 'Work', tab: 'profile' }, { id: 'code', title: 'Code' }];
  assert.equal(resolveHash(sections, '').tab, 'profile');
  assert.equal(resolveHash(sections, 'work').tab, 'profile');
  assert.deepEqual(onPage(sections, sections[1]).map((s) => s.id), ['profile', 'work']);
  assert.equal(tabLinks(sections, 'profile').match(/<a /g).length, 2);
});
