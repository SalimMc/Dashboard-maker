/**
 * @file Builds the data of a configured dashboard: prepares the target (clone or profile), detects the
 * project type, picks the sections and runs their analyzers.
 */

import path from 'node:path';
import { cloneRepo } from './git.js';
import { createGitHub } from './github.js';
import { createRepoContext, createUserContext } from './context.js';
import { runSections } from '../analyzers/index.js';
import { detectProject } from '../../site/js/shared/detect.js';
import { manifestPaths } from '../../site/js/shared/frameworks.js';
import { isIgnoredPath } from '../../site/js/shared/languages.js';
import { projectType } from '../../site/js/shared/project-types.js';
import { defaultSections } from '../../site/js/shared/sections.js';

/**
 * Prepares a repository target: checks it, clones it and detects its type.
 * @param {object} config - Normalized config.
 * @param {object} gh - GitHub client.
 * @param {string} workDir - Working folder for the clone.
 * @param {(m: string) => void} log - Logger.
 * @returns {Promise<{ctx: object, detection: object}>} Context and detection (type forced by the config if set).
 */
async function prepareRepo(config, gh, workDir, log) {
  const { repo } = config.target;
  const repoInfo = await gh.rest(`/repos/${repo}`);
  const sizeMb = Math.round(repoInfo.size / 1024);
  if (sizeMb > config.limits.repoSizeMb) {
    throw new Error(`${repo} is ${sizeMb} MB, over the ${config.limits.repoSizeMb} MB limit (raise "limits.repoSizeMb" to allow it).`);
  }
  const dir = path.join(workDir, 'repos', repo.replace('/', '__'));
  log(`Cloning ${repo} (${sizeMb} MB)…`);
  cloneRepo(repo, dir);
  const ctx = createRepoContext({ config, dir, gh, repoInfo });
  const paths = ctx.files();
  const manifests = Object.fromEntries(manifestPaths(paths, isIgnoredPath).map((p) => [p, ctx.readText(p) || '']));
  const detected = detectProject({ paths, manifests });
  log(`Detected: ${detected.label} (${detected.confidence} confidence)`);
  const forced = config.projectType && config.projectType !== detected.type;
  const detection = forced ? { ...detected, detectedType: detected.type, type: config.projectType, label: projectType(config.projectType).label } : detected;
  return { ctx, detection };
}

/**
 * Builds the full data.json content of a configured dashboard.
 * @param {object} config - Normalized config (shared/config.js).
 * @param {{token: string | null, workDir: string, host: object, engine: string, history?: object[],
 *   log?: (m: string) => void}} options - Build options; `history` holds the previous snapshots (scripts/lib/snapshots.js).
 * @returns {Promise<object>} The dashboard data (see docs/data-format.md).
 */
export async function buildDashboard(config, { token, workDir, host, engine, history = [], log = () => {} }) {
  const gh = createGitHub({ token });
  const base = { configured: true, engine, host, generatedAt: new Date().toISOString(), target: config.target, settings: config.settings };
  let ctx;
  let detection = null;
  try {
    if (config.target.kind === 'repo') ({ ctx, detection } = await prepareRepo(config, gh, workDir, log));
    else ctx = createUserContext({ config, gh, user: await gh.rest(`/users/${config.target.login}`) });
  } catch (err) {
    return { ...base, fatal: err.message };
  }
  ctx.history = history;
  const ids = config.sections || defaultSections(config.target.kind, detection);
  log(`Sections: ${ids.join(', ')}`);
  const sections = await runSections(ids, ctx, detection, log);
  log(`${gh.calls()} API calls`);
  return { ...base, detection, people: ctx.people || {}, sections };
}
