/**
 * @file HTML of the setup page parts specific to groups of repositories: the profile / group choice and the
 * member list. Pure functions returning strings; js/setup/main.js wires the events.
 */

import { esc } from '../core/format.js';
import { repoSectionsFor } from '../shared/sections.js';

/**
 * Choice shown for a user or organization: a profile dashboard, or a group of all its repositories.
 * @param {string} login - GitHub login.
 * @param {'profile'|'group'} scope - Current choice.
 * @returns {string} HTML.
 */
export const scopeChoice = (login, scope) => `<div class="scope">
  <label><input type="radio" name="scope" value="profile"${scope === 'profile' ? ' checked' : ''}> the <b>profile</b> of @${esc(login)}</label>
  <label><input type="radio" name="scope" value="group"${scope === 'group' ? ' checked' : ''}> <b>all its repositories</b> together (commits, pull requests, code…)</label></div>`;

/**
 * Members of an organization group: one checkbox per repository (unchecked ones are excluded).
 * @param {{repo: string, description: string | null}[]} repos - Repositories from probeOrgRepos().
 * @param {number} max - limits.groupRepos: only the most recently pushed ones are analyzed.
 * @param {string[]} [exclude] - Repositories left out by the current config (any case).
 * @returns {string} HTML.
 */
export function orgMembers(repos, max, exclude = []) {
  const out = new Set(exclude.map((r) => r.toLowerCase()));
  const checks = repos.map((r) => `<label class="check"><input type="checkbox" name="member" value="${esc(r.repo)}"${out.has(r.repo.toLowerCase()) ? '' : ' checked'}>
    <span><b>${esc(r.repo.split('/')[1])}</b><span class="muted small">${esc(r.description || '')}</span></span></label>`).join('');
  return `<h4>Repositories</h4><p class="muted small">Untick a repository to leave it out. New repositories join automatically; the
    ${max} most recently pushed are analyzed (<code>limits.groupRepos</code>). Their own sections (screens, routes…) are chosen at each
    build from their detected type.</p><div class="checks cols">${checks}</div>`;
}

/**
 * Members of a group of listed repositories: their detected type and their own sections.
 * @param {{repo: string, detection: object}[]} members - Repositories from probeRepos().
 * @param {Record<string, string[]>} [chosen] - repoSections of the current config (keys in any case).
 * @returns {string} HTML.
 */
export function listedMembers(members, chosen = {}) {
  const lower = Object.fromEntries(Object.entries(chosen).map(([k, v]) => [k.toLowerCase(), v]));
  const block = (m) => {
    const picked = lower[m.repo.toLowerCase()];
    const checks = repoSectionsFor(m.detection).map((s) => `<label class="inline"><input type="checkbox" name="repoSection" data-repo="${esc(m.repo)}"
      value="${esc(s.id)}"${(picked ? picked.includes(s.id) : s.isRecommended) ? ' checked' : ''}> ${esc(s.title)}</label>`).join('');
    return `<div class="member"><b>${esc(m.repo)}</b> <span class="muted small">${esc(m.detection.label)}, ${esc(m.detection.confidence)} confidence</span>
      <div class="inline-checks">${checks}</div></div>`;
  };
  return `<h4>Sections of each repository</h4><p class="muted small">Shown as their own tabs, after the shared ones.</p>${members.map(block).join('')}`;
}
