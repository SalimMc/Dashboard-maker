/**
 * @file Tests of reconfiguring a dashboard: the build picks the newest saved config, the setup page keeps the
 * choices of the current config, and a rebuilt config keeps custom limits.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findConfigFile, newestConfigName } from '../scripts/lib/output.js';
import { buildConfig, normalizeConfig } from '../site/js/shared/config.js';
import { prefillOf, savedFor } from '../site/js/setup/current.js';
import { listedMembers, orgMembers } from '../site/js/setup/group-views.js';
import { optionsStep } from '../site/js/setup/views.js';

test('the newest saved config wins over dashboard.config.json', () => {
  assert.equal(newestConfigName(['2026-12-01T09-00-00Z.json', 'README.md', '2026-12-12T10-30-05Z.json', '2026-11-30T23-59-59Z.json']), '2026-12-12T10-30-05Z.json');
  assert.equal(newestConfigName(['notes.txt']), null);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'host-'));
  const main = path.join(dir, 'dashboard.config.json');
  assert.equal(findConfigFile(main), main); // no folder
  fs.mkdirSync(path.join(dir, 'dashboard-configs'));
  assert.equal(findConfigFile(main), main); // empty folder
  fs.writeFileSync(path.join(dir, 'dashboard-configs', '2026-12-12T10-30-05Z.json'), '{}');
  assert.equal(findConfigFile(main), path.join(dir, 'dashboard-configs', '2026-12-12T10-30-05Z.json'));
});

test('savedFor keeps the current choices only for the same target', () => {
  const org = { target: { kind: 'group', org: 'SwEnt-FestivAR' } };
  assert.equal(savedFor(org, { kind: 'group', org: 'swent-festivar' }), org);
  assert.equal(savedFor(org, { kind: 'group', org: 'other' }), null);
  assert.equal(savedFor(org, { kind: 'group', repos: ['o/a'] }), null);
  assert.equal(savedFor(org, { kind: 'user', login: 'SwEnt-FestivAR' }), null);
  const list = { target: { kind: 'group', repos: ['o/a'] } };
  assert.equal(savedFor(list, { kind: 'group', repos: ['o/a', 'o/b'] }), list); // a repository added
  assert.equal(savedFor({ target: { kind: 'repo', repo: 'O/A' } }, { kind: 'repo', repo: 'o/a' })?.target.repo, 'O/A');
  assert.equal(savedFor(null, { kind: 'repo', repo: 'o/a' }), null);
  assert.equal(prefillOf(list.target), 'https://github.com/o/a');
  assert.equal(prefillOf(org.target), 'https://github.com/SwEnt-FestivAR');
});

test('the setup steps show the current sections, members and per-repository sections', () => {
  const checked = (html, name) => [...html.matchAll(new RegExp(`name="${name}"[^>]*value="([^"]+)"[^>]*checked|name="${name}" value="([^"]+)" checked`, 'g'))].map((m) => m[1] || m[2]);
  const html = optionsStep({ kind: 'group', org: 'o' }, null, { title: '', timezone: 'UTC', hideBots: true }, '', ['projects', 'trends']);
  assert.deepEqual(checked(html, 'section'), ['projects', 'trends']);
  const members = orgMembers([{ repo: 'o/a' }, { repo: 'o/b' }], 20, ['O/B']);
  assert.deepEqual(checked(members, 'member'), ['o/a']);
  const traits = { database: [], mvvm: false, tests: false, ci: false, docker: false, notebooks: 0 };
  const listed = listedMembers([{ repo: 'o/a', detection: { type: 'android', label: 'Android app', confidence: 'high', traits } }], { 'O/A': ['routes'] });
  assert.deepEqual(checked(listed, 'repoSection'), ['routes']);
});

test('a rebuilt config keeps custom limits only', () => {
  const config = buildConfig({ target: { kind: 'group', org: 'o' }, limits: { commits: 3000, pulls: 1000 } });
  assert.deepEqual(config.limits, { commits: 3000 });
  assert.ok(normalizeConfig(config).ok);
  assert.equal(buildConfig({ target: { kind: 'repo', repo: 'o/a' } }).limits, undefined);
});
