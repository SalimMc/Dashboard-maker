/**
 * @file Group targets: lists the member repositories, prepares each one and runs the sections.
 *
 * Group-wide sections run once on the merged context (scripts/lib/group-context.js). Per-repository sections
 * (screens, routes, data model…) run on each member that needs them, as their own tabs: their entry in
 * data.json carries `repo` and a unique `key` (docs/data-format.md).
 */

import { prepareRepo } from './repo-target.js';
import { createGroupContext } from './group-context.js';
import { runSections } from '../analyzers/index.js';
import { defaultSections, repoSectionsFor } from '../../site/js/shared/sections.js';
import { isGroupCandidate } from '../../site/js/shared/targets.js';

/**
 * Lists the member repositories of a group with their GET /repos data, within limits.groupRepos.
 * With `org`, keeps the public repositories that are neither forks, archived, empty nor excluded, most
 * recently pushed first.
 * @param {object} config - Normalized config with a group target.
 * @param {object} gh - GitHub client.
 * @returns {Promise<{infos: object[], skipped: {repo: string, reason: string}[]}>} Members to analyze, and repositories
 *   left out: over the limit, and (listed repositories only) not found or empty.
 */
export async function listGroupRepos(config, gh) {
  const { target, limits } = config;
  const skipped = [];
  let infos;
  if (target.org) {
    const excluded = new Set((target.exclude || []).map((r) => r.toLowerCase()));
    const all = await gh.rest(`/users/${target.org}/repos?type=owner&sort=pushed&per_page=100`, { all: true, maxItems: limits.repos });
    infos = all.filter((r) => isGroupCandidate(r) && !excluded.has(r.full_name.toLowerCase()));
  } else {
    const found = await Promise.all(target.repos.map((repo) => gh.rest(`/repos/${repo}`).catch((err) => ({ full_name: repo, error: err.message }))));
    for (const r of found.filter((x) => x.error || !(x.size > 0))) skipped.push({ repo: r.full_name, reason: r.error || 'empty repository' });
    infos = found.filter((x) => !x.error && x.size > 0);
  }
  for (const r of infos.slice(limits.groupRepos)) skipped.push({ repo: r.full_name, reason: `over limits.groupRepos (${limits.groupRepos})` });
  return { infos: infos.slice(0, limits.groupRepos), skipped };
}

/**
 * Prepares every member (size check, clone, detection). A member that fails is skipped, not fatal.
 * @param {object} config - Normalized config with a group target.
 * @param {object} gh - GitHub client.
 * @param {string} workDir - Working folder for the clones.
 * @param {(m: string) => void} log - Logger.
 * @returns {Promise<object>} The group context, with `skipped: [{repo, reason}]`.
 */
export async function prepareGroup(config, gh, workDir, log) {
  const { infos, skipped } = await listGroupRepos(config, gh);
  const parts = [];
  for (const info of infos) {
    try {
      parts.push(await prepareRepo(config, gh, workDir, log, info.full_name, info));
    } catch (err) {
      skipped.push({ repo: info.full_name, reason: err.message });
      log(`  skipped ${info.full_name}: ${err.message}`);
    }
  }
  if (!parts.length) throw new Error(`No repository of the group could be analyzed${skipped.length ? `: ${skipped.map((s) => s.reason).join('; ')}` : ''}.`);
  return Object.assign(createGroupContext({ config, gh, parts }), { skipped });
}

/**
 * Per-repository section ids of a member: from `repoSections` when listed there, otherwise recommended.
 * @param {object} config - Normalized config.
 * @param {{repo: string, detection: object}} part - Member.
 * @returns {string[]} Section ids.
 */
export function memberSections(config, part) {
  const listed = Object.entries(config.repoSections || {}).find(([repo]) => repo.toLowerCase() === part.repo.toLowerCase());
  return listed ? listed[1] : repoSectionsFor(part.detection).filter((s) => s.isRecommended).map((s) => s.id);
}

/**
 * Runs the group-wide sections, then the per-repository ones, placed before Trends.
 * @param {object} config - Normalized config.
 * @param {object} ctx - Group context.
 * @param {(m: string) => void} log - Logger.
 * @returns {Promise<object[]>} Section entries for data.json.
 */
export async function runGroupSections(config, ctx, log) {
  const ids = config.sections || defaultSections('group', null);
  log(`Sections: ${ids.join(', ')}`);
  const shared = await runSections(ids, ctx, null, log);
  const perRepo = [];
  for (const part of ctx.parts) {
    const name = part.repo.split('/')[1];
    for (const s of await runSections(memberSections(config, part), part.ctx, part.detection, log)) {
      perRepo.push({ ...s, key: `${s.id}--${part.repo.replace('/', '--')}`, title: `${s.title} · ${name}`, repo: part.repo });
    }
  }
  const at = shared.findIndex((s) => s.id === 'trends');
  return at < 0 ? [...shared, ...perRepo] : [...shared.slice(0, at), ...perRepo, ...shared.slice(at)];
}
