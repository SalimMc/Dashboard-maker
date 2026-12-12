/**
 * @file Buddies: their news on the second screen (the setting is in link-lists.test.js).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buddies, buddyEvents, buddyReads, buddyRows } from '../site/js/wall/buddies.js';
import { wallFacts } from '../site/js/wall/facts.js';

const NOW = Date.parse('2026-12-12T12:00:00Z');
const target = { kind: 'user', login: 'ann' };
const item = (number, login, more = {}) => ({ number, title: `item ${number}`, user: { login }, state: 'open', repository_url: 'https://api.github.com/repos/o/a', created_at: '2026-12-11T10:00:00Z', updated_at: '2026-12-12T10:00:00Z', ...more });
const commit = (sha, login, time = '2026-12-12T09:00:00Z') => ({ sha, commit: { message: `${sha}\n\nbody`, author: { name: 'bob' }, committer: { date: time } }, author: login && { login, avatar_url: 'a.png' }, repository: { full_name: 'o/a' }, parents: [] });

test('the searches take turns, two a minute, and nobody is forgotten', () => {
  const logins = ['a', 'b', 'c', 'd', 'e'];
  const reads = Array.from({ length: 10 }, (_, minute) => buddyReads(minute, logins, NOW));
  assert.ok(reads.every((r) => r.length === 2));
  assert.match(decodeURIComponent(reads[0][0].path), /author:a author:b author:c author:d author:e updated:>=2026-12-05/);
  const names = reads.flat().filter((r) => r.kind === 'buddyCommits').map((r) => /author:(\w)/.exec(decodeURIComponent(r.path))[1]);
  assert.deepEqual(names.slice(0, 5), logins);
  assert.equal(buddyReads(1, ['a'], NOW).length, 1);
  assert.deepEqual(buddyReads(0, [], NOW), []);
});

test('only the recent work of the buddies is kept', () => {
  const commits = [commit('s1', 'BOB'), commit('s2', 'stranger'), commit('s3', null), commit('s4', 'bob', '2026-11-01T09:00:00Z')];
  assert.deepEqual(buddyEvents('buddyCommits', commits, ['bob'], NOW).map((e) => e.id), ['s1']);
  const items = [item(1, 'bob'), item(2, 'bob', { created_at: '2026-01-01T10:00:00Z' }), item(3, 'eve'), item(4, 'bob', { state: 'closed', closed_at: '2026-12-12T10:00:00Z', pull_request: { merged_at: '2026-12-12T10:00:00Z' } })];
  assert.deepEqual(buddyEvents('buddyItems', items, ['bob'], NOW).map((e) => [e.n, e.kind, e.time]), [[1, 'opened', '2026-12-11T10:00:00Z'], [4, 'merged', '2026-12-12T10:00:00Z']]);
});

test('a busy buddy does not hide the others', () => {
  const news = [...[1, 2, 3, 4, 5].map((n) => ({ login: 'bob', repo: 'o/a', n, kind: 'opened' })), { login: 'cat', repo: 'o/a', n: 6, kind: 'opened' }];
  assert.deepEqual(buddyRows(news).map((r) => r.n), [1, 2, 3, 6, 4, 5]);
});

test('the scene groups commits, escapes titles and is only for a person', () => {
  const news = [...buddyEvents('buddyCommits', [commit('<b>', 'bob'), commit('s2', 'bob')], ['bob'], NOW), ...buddyEvents('buddyItems', [item(1, 'bob')], ['bob'], NOW)];
  assert.deepEqual(buddyRows(news).map((r) => [r.kind, r.times]), [['commit', 2], ['opened', 1]]);
  const steps = ['merged', 'opened'].map((kind) => ({ login: 'bob', repo: 'o/a', n: 1, kind }));
  assert.deepEqual(buddyRows(steps).map((r) => [r.kind, r.times]), [['merged', 1]]);
  const html = buddies({ buddies: { news } }, { people: {}, target });
  assert.match(html, /2 commits/);
  assert.match(html, /&lt;b&gt;/);
  assert.doesNotMatch(html, /undefined|NaN/);
  assert.equal(buddies({ buddies: { news: [] } }, { people: {}, target }), '');
  const settings = { buddies: ['bob'] };
  assert.deepEqual(wallFacts({ target, settings, sections: [] }, '2026-12-12').buddies, { logins: ['bob'], news: [] });
  assert.equal(wallFacts({ target: { kind: 'repo', repo: 'o/a' }, settings, sections: [] }, '2026-12-12').buddies, null);
});
