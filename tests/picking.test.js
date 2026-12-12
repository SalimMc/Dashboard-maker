/**
 * @file Tests of picking repositories on the setup page: their order, the ones ticked at first, and the
 * per-repository sections written in the config.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeRepoSections } from '../site/js/setup/current.js';
import { orgMembers, pickMembers, repoSectionsView } from '../site/js/setup/group-views.js';
import { DEFAULT_PICKS, initialPicks, rankRepos } from '../site/js/setup/ranking.js';

const commit = (full_name, extra = {}) => ({ full_name, description: null, fork: false, private: false, ...extra });

test('rankRepos puts the repositories with the most recent commits first, whoever hosts them', () => {
  const own = [{ repo: 'me/new', description: 'n' }, { repo: 'me/main', description: 'm' }, { repo: 'me/old', description: null }];
  const ranked = rankRepos(own, [commit('team/app'), commit('Me/Main'), commit('team/app'), commit('x/fork', { fork: true })]);
  assert.deepEqual(ranked.map((r) => [r.repo, r.commits]), [['team/app', 2], ['me/main', 1], ['me/new', 0], ['me/old', 0]]);
  assert.deepEqual(rankRepos(own, []).map((r) => r.repo), ['me/new', 'me/main', 'me/old']); // search unavailable
});

test('initialPicks starts from the current config, otherwise from the first repositories', () => {
  const ranked = Array.from({ length: 12 }, (_, i) => ({ repo: `o/r${i}` }));
  assert.equal(initialPicks(ranked, [], 10).length, DEFAULT_PICKS);
  assert.deepEqual(initialPicks(ranked, [], 2), ['o/r0', 'o/r1']);
  assert.deepEqual(initialPicks(ranked, ['O/R7', 'other/x'], 10), ['o/r7']);
  assert.equal(initialPicks(ranked, ['other/x'], 10).length, DEFAULT_PICKS); // a list about something else
});

test('mergeRepoSections writes changed choices, keeps unseen ones and drops repositories out of the group', () => {
  const saved = { 'o/a': ['screens'], 'O/B': ['routes'], 'o/gone': ['game'] };
  const shown = [{ repo: 'o/b', picked: ['screens'], recommended: ['screens'] }, { repo: 'o/c', picked: [], recommended: ['routes'] }];
  assert.deepEqual(mergeRepoSections(saved, shown, { kind: 'group', repos: ['o/a', 'o/b', 'o/c'] }), { 'o/a': ['screens'], 'o/c': [] });
  assert.deepEqual(mergeRepoSections(saved, [], { kind: 'group', org: 'o', exclude: ['O/Gone'] }), { 'o/a': ['screens'], 'O/B': ['routes'] });
  assert.deepEqual(mergeRepoSections(null, [], { kind: 'repo', repo: 'o/a' }), {});
});

test('member lists offer the sections of each repository', () => {
  assert.match(orgMembers([{ repo: 'o/a', description: null }], 20), /data-sections="o\/a"/);
  const html = pickMembers([{ repo: 't/app', description: '<b>', commits: 3 }, { repo: 'o/a', description: null, commits: 0 }], ['t/app'], 10);
  assert.match(html, /value="t\/app" checked/);
  assert.match(html, /3 recent commits · &lt;b&gt;/);
  assert.doesNotMatch(html, /value="o\/a" checked/);
  const detection = { type: 'android', label: 'Android app', confidence: 'high', traits: { database: [], mvvm: false, tests: false, ci: false, docker: false, notebooks: 0 } };
  assert.match(repoSectionsView({ repo: 'o/a', detection }, { 'O/A': ['routes'] }), /value="routes" checked/);
});
