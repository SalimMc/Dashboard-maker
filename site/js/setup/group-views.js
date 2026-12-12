/**
 * @file HTML of the setup page parts specific to groups of repositories: what to show of a profile, the
 * repositories to tick and the sections of each one. Pure functions returning strings; js/setup/main.js wires
 * the events.
 */

import { esc, fmtNum } from '../core/format.js';
import { repoSectionsFor } from '../shared/sections.js';

/** What a dashboard can show of a user or organization, with the text of each choice. */
const SCOPES = {
  profile: 'the <b>profile</b>: repositories, languages, contributions',
  group: '<b>all its repositories</b> together, new ones included (commits, pull requests, code…)',
  pick: '<b>only the repositories I pick</b>, such as the ones worked on the most',
};

/**
 * Choice shown for a user or organization.
 * @param {string} login - GitHub login.
 * @param {'profile'|'group'|'pick'} scope - Current choice.
 * @returns {string} HTML.
 */
export const scopeChoice = (login, scope) => `<div class="scope"><span class="muted small">What to show of @${esc(login)}:</span>
  ${Object.entries(SCOPES).map(([id, text]) => `<label><input type="radio" name="scope" value="${id}"${id === scope ? ' checked' : ''}> ${text}</label>`).join('')}</div>`;

/**
 * One repository to tick, with a button that reads it and shows its sections (repoSectionsView()).
 * @param {{repo: string, description: string | null, commits?: number}} r - Repository.
 * @param {boolean} checked - Initial state.
 * @param {string} name - Name to show.
 * @returns {string} HTML.
 */
const memberCheck = (r, checked, name) => `<div class="pick"><label class="check"><input type="checkbox" name="member" value="${esc(r.repo)}"${checked ? ' checked' : ''}>
  <span><b>${esc(name)}</b><span class="muted small">${r.commits ? `${fmtNum(r.commits)} recent commit${r.commits > 1 ? 's' : ''}${r.description ? ' · ' : ''}` : ''}${esc(r.description || '')}</span></span></label>
  <div class="pick-sections"><button class="link-btn" type="button" data-sections="${esc(r.repo)}">Choose its sections</button></div></div>`;

/** Explanation of the "Choose its sections" buttons. */
const SECTIONS_HINT = 'Each repository also gets its own tabs (screens, routes…) from its detected type; <b>Choose its sections</b> changes them.';

/**
 * Every repository of an account: one checkbox per repository (unticked ones are excluded).
 * @param {{repo: string, description: string | null}[]} repos - Repositories from probeOrgRepos().
 * @param {number} max - limits.groupRepos: only the most recently pushed ones are analyzed.
 * @param {string[]} [exclude] - Repositories left out by the current config (any case).
 * @returns {string} HTML.
 */
export function orgMembers(repos, max, exclude = []) {
  const out = new Set(exclude.map((r) => r.toLowerCase()));
  return `<h4>Repositories</h4><p class="muted small">Untick a repository to leave it out. New repositories join automatically; the
    ${max} most recently pushed are analyzed (<code>limits.groupRepos</code>). ${SECTIONS_HINT}</p>
    <div class="checks cols">${repos.map((r) => memberCheck(r, !out.has(r.repo.toLowerCase()), r.repo.split('/')[1])).join('')}</div>`;
}

/**
 * Repositories to pick: the ticked ones are the group.
 * @param {{repo: string, description: string | null, commits: number}[]} repos - Repositories from rankRepos().
 * @param {string[]} ticked - Repositories ticked at first (initialPicks()).
 * @param {number} max - Most repositories that can be ticked.
 * @returns {string} HTML; js/setup/choices.js keeps #pickCount up to date.
 */
export function pickMembers(repos, ticked, max) {
  const order = repos.some((r) => r.commits) ? 'those with the most recent commits by this person first, whoever hosts them' : 'most recently pushed first';
  return `<h4>Repositories (<span id="pickCount"></span>)</h4><p class="muted small">Tick up to ${max} repositories, ${order}. ${SECTIONS_HINT}</p>
    <div class="checks cols">${repos.map((r) => memberCheck(r, ticked.includes(r.repo), r.repo)).join('')}</div>`;
}

/**
 * Detected type of a repository and the checkboxes of its own sections.
 * @param {{repo: string, detection: object}} m - Repository and its detection.
 * @param {Record<string, string[]> | null} [chosen] - repoSections of the current config (keys in any case).
 * @returns {string} HTML.
 */
export function repoSectionsView(m, chosen) {
  const picked = Object.entries(chosen || {}).find(([repo]) => repo.toLowerCase() === m.repo.toLowerCase())?.[1];
  const checks = repoSectionsFor(m.detection).map((s) => `<label class="inline"><input type="checkbox" name="repoSection" data-repo="${esc(m.repo)}"
      value="${esc(s.id)}"${(picked ? picked.includes(s.id) : s.isRecommended) ? ' checked' : ''}> ${esc(s.title)}</label>`).join('');
  return `<span class="muted small">${esc(m.detection.label)}, ${esc(m.detection.confidence)} confidence</span><div class="inline-checks">${checks}</div>`;
}

/**
 * Members of a group of listed repositories: their detected type and their own sections.
 * @param {{repo: string, detection: object}[]} members - Repositories from probeRepos().
 * @param {Record<string, string[]> | null} [chosen] - repoSections of the current config.
 * @returns {string} HTML.
 */
export const listedMembers = (members, chosen) => `<h4>Sections of each repository</h4><p class="muted small">Shown as their own tabs, after the shared ones.</p>
  ${members.map((m) => `<div class="member"><b>${esc(m.repo)}</b> ${repoSectionsView(m, chosen)}</div>`).join('')}`;
