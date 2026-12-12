/**
 * @file End-to-end test of the repository pipeline without network: a real temporary git repository,
 * a fake GitHub client, the real context and every repository analyzer.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runSections } from '../scripts/analyzers/index.js';
import { createRepoContext } from '../scripts/lib/context.js';
import { normalizeConfig } from '../site/js/shared/config.js';
import { detectProject } from '../site/js/shared/detect.js';
import { SECTIONS } from '../site/js/shared/sections.js';

/**
 * Creates a small Android-like git repository with two authors.
 * @returns {string} Its folder.
 */
function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-'));
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], { stdio: 'pipe' });
  const commit = (name, email, date, files) => {
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      fs.writeFileSync(path.join(dir, file), text);
    }
    git('add', '-A');
    execFileSync('git', ['-C', dir, '-c', `user.name=${name}`, '-c', `user.email=${email}`, 'commit', '-q', '-m', `add ${Object.keys(files)[0]}`],
      { env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } });
  };
  git('init', '-q', '-b', 'main');
  commit('Ann', 'ann@x.io', '2026-01-05T10:00:00Z', { 'app/build.gradle.kts': 'plugins { id("com.android.application") }\n', 'app/src/main/AndroidManifest.xml': '<manifest/>\n' });
  commit('Bob', '7+bob@users.noreply.github.com', '2026-01-06T15:00:00Z', {
    'app/src/main/java/x/ui/home/HomeScreen.kt': 'fun Home() {}\n',
    'app/src/main/java/x/ui/home/HomeViewModel.kt': 'class HomeViewModel\nconst val USERS = "users"\nval q = db.collection(USERS)\n',
  });
  commit('Ann', 'ann@x.io', '2026-01-13T09:00:00Z', { 'app/src/test/java/x/HomeViewModelTest.kt': 'class T\n', 'app/src/main/java/x/ui/home/HomeScreen.kt': 'fun Home() {}\n// v2\n' });
  return dir;
}

/** Fake GitHub client returning canned API data. */
const fakeGh = {
  hasToken: false,
  calls: () => 0,
  rest: async (p) => {
    if (p.includes('/commits')) return [{ author: { login: 'ann', avatar_url: 'a.png' }, commit: { author: { name: 'Ann', email: 'ann@x.io' } } }];
    if (p.includes('/pulls')) return [{ number: 1, title: 'Home', state: 'closed', user: { login: 'bob' }, created_at: '2026-01-06T10:00:00Z', merged_at: '2026-01-06T12:00:00Z' }];
    if (p.includes('/issues')) return [{ number: 2, title: 'Bug', state: 'open', user: { login: 'ann' }, created_at: '2026-01-07T10:00:00Z', labels: [], assignees: [] }, { number: 1, pull_request: {} }];
    if (p.includes('/languages')) return { Kotlin: 120 };
    if (p.includes('/stargazers')) return [{ starred_at: '2026-01-06T10:00:00Z' }, { starred_at: '2026-01-14T10:00:00Z' }];
    throw new Error(`unexpected ${p}`);
  },
};

test('every repository section builds from a real clone', async () => {
  const dir = makeRepo();
  const { config } = normalizeConfig({ target: 'o/app', settings: { timezone: 'UTC' } });
  const ctx = createRepoContext({ config, dir, gh: fakeGh, repoInfo: { stargazers_count: 2, forks_count: 0, default_branch: 'main', topics: [], created_at: '2026-01-05T08:00:00Z' } });
  ctx.history = [{ day: '2000-01-01', stars: 0 }];
  const detection = detectProject({ paths: ctx.files(), manifests: { 'app/build.gradle.kts': ctx.readText('app/build.gradle.kts') } });
  assert.equal(detection.type, 'android');

  const ids = SECTIONS.filter((s) => s.target !== 'user').map((s) => s.id);
  const sections = Object.fromEntries((await runSections(ids, ctx, detection)).map((s) => [s.id, s]));
  for (const id of ids) assert.equal(sections[id].error, undefined, `${id}: ${sections[id].error}`);

  const { overview, contributors, activity, screens } = Object.fromEntries(Object.entries(sections).map(([k, v]) => [k, v.data]));
  assert.deepEqual(overview.totals, { commits: 3, contributors: 2, files: 5, openPulls: 0, openIssues: 1 });
  assert.deepEqual(contributors.people.map((p) => [p.login, p.commits, p.prsMerged]), [['ann', 2, 0], ['bob', 1, 1]]);
  assert.deepEqual(activity.commits, [2, 1]);
  assert.equal(activity.heatmap[1][15], 1); // Bob, Tuesday 15:00 UTC
  assert.deepEqual(screens.counts, { units: 1, paired: 1, screenOnly: 0, viewModelOnly: 0 });
  assert.equal(screens.units[0].screen.creator, 'bob');
  assert.equal(screens.units[0].screen.commits, 2);
  assert.deepEqual(sections['data-model'].data.collections, [{ name: 'users', refs: 1, files: 1 }]);
  assert.equal(sections.code.data.testFiles, 1);

  const trends = sections.trends.data;
  assert.equal(trends.snapshots.length, 2);
  assert.equal(trends.snapshots[0].day, '2000-01-01');
  const today = trends.snapshots[1];
  assert.deepEqual([today.stars, today.openIssues, today.contributors, today.testLines], [2, 1, 2, sections.code.data.testLines]);
  assert.equal(today.lines + today.testLines, sections.code.data.lines);
  const code = trends.series.find((s) => s.id === 'code');
  assert.equal(code.lines[0].data.at(-1), today.lines);
  assert.equal(trends.series.find((s) => s.id === 'stars').lines[0].data.at(-1), 2);
  assert.equal(trends.series.find((s) => s.id === 'contributors').lines[0].data.at(-1), 2);
});

test('readText refuses paths outside the clone', () => {
  const dir = makeRepo();
  const { config } = normalizeConfig({ target: 'o/app' });
  const ctx = createRepoContext({ config, dir, gh: fakeGh, repoInfo: {} });
  assert.equal(ctx.readText('../../etc/passwd'), null);
  assert.equal(ctx.readText('missing.txt'), null);
  assert.match(ctx.readText('app/build.gradle.kts'), /android/);
});
