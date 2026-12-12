/**
 * @file Tests of the reusable workflow: the permissions its jobs ask for. GitHub refuses to start a workflow when
 * a job asks for more than the caller grants, so asking for more breaks every existing dashboard.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ENGINE_ROOT } from '../scripts/lib/output.js';

/** What the workflows of the first starter (v1.0.0) grant: the most a job of v1 may ask for. */
const GRANTED = ['contents: read', 'pages: write', 'id-token: write'];

test('the jobs that can write to the dashboard repository run no engine code', () => {
  const jobs = fs.readFileSync(path.join(ENGINE_ROOT, '.github/workflows/build.yml'), 'utf8').split('\njobs:\n')[1].split(/^ {2}(?=[\w-]+:$)/m).filter(Boolean);
  const free = jobs.filter((job) => !/^ {4}permissions:/m.test(job));
  assert.deepEqual(free.map((job) => job.split(':')[0]), ['save-history', 'readme']);
  for (const job of free) assert.doesNotMatch(job, /actions\/checkout|engine\/|node /);
});

test('build.yml never asks for more than the oldest dashboards grant', () => {
  const lines = fs.readFileSync(path.join(ENGINE_ROOT, '.github/workflows/build.yml'), 'utf8').split('\n');
  const asked = lines.filter((l) => /^\s+(actions|contents|id-token|issues|packages|pages|pull-requests): (read|write)\b/.test(l)).map((l) => l.trim().replace(/\s+#.*$/, ''));
  assert.ok(asked.includes('contents: read'), 'the build job must stay read-only');
  assert.deepEqual(asked.filter((p) => !GRANTED.includes(p)), []);
  assert.ok(!lines.some((l) => /^\s*permissions:\s*write-all/.test(l)));
});
