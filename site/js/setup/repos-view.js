/**
 * @file Repository parts of the config page: what to show of an account, the repositories to tick and the table of
 * the sections of each one. Pure functions returning strings; js/setup/config-page.js wires the events.
 */

import { ago, esc, fmtNum } from '../core/format.js';
import { isPerRepo, SECTIONS } from '../shared/sections.js';
import { ACTIVITY_SPANS } from './ranking.js';

/** What a dashboard can show of a profile or organization. */
const SCOPES = [
  ['pick', 'Repositories I pick', 'the ones ticked below, and only them'],
  ['group', 'All its repositories', 'new ones join by themselves; untick those to leave out'],
  ['profile', 'The profile itself', 'repositories, languages and contributions, without reading the code'],
];

/**
 * Choice of what to show of an account.
 * @param {string} scope - Current choice.
 * @returns {string} HTML.
 */
export const scopeCard = (scope) => `<section class="card"><div class="card-head"><h3>What to show</h3></div><div class="cells">
  ${SCOPES.map(([id, title, text]) => `<label class="cell"><input type="radio" name="scope" value="${id}"${id === scope ? ' checked' : ''}><span><b>${title}</b><span class="muted small">${text}</span></span></label>`).join('')}</div></section>`;

/**
 * Line of facts about a repository.
 * @param {{description?: string | null, language?: string | null, pushed?: string | null, commits?: number}} r - Repository.
 * @param {boolean} estimated - Whether commit counts are estimates.
 * @returns {string} Text.
 */
const facts = (r, estimated) => [r.commits && `${estimated ? 'about ' : ''}${fmtNum(r.commits)} commit${r.commits > 1 ? 's' : ''}`, r.language, r.pushed && `pushed ${ago(r.pushed)}`].filter(Boolean).join(' · ');

/**
 * Controls that tick the most active repositories.
 * @param {{count: number, days: number}} top - Current choice.
 * @param {{max: number, person: boolean}} options - Most repositories, and whether commits of a person can be counted.
 * @returns {string} HTML.
 */
function topControls(top, { max, person }) {
  const option = (value, text, now) => `<option value="${value}"${value === now ? ' selected' : ''}>${text}</option>`;
  const counts = Array.from({ length: max }, (_, i) => option(i + 1, i + 1, top.count)).join('');
  const spans = ACTIVITY_SPANS.map((s) => option(s.days, s.label, top.days)).join('');
  return `<div class="top-picks"><span>Take the</span><select id="topCount" aria-label="Number of repositories">${counts}</select>
    ${person ? `<span>repositories with the most commits by this person over</span><select id="topDays" aria-label="Period">${spans}</select>` : '<span>most recently pushed repositories</span>'}</div>`;
}

/**
 * Repositories to tick.
 * @param {object} state - Page state (js/setup/state.js).
 * @param {{max: number, person: boolean}} options - Most repositories that can be ticked, and whether the account is a person.
 * @returns {string} HTML.
 */
export function reposCard(state, { max, person }) {
  const picking = state.scope === 'pick';
  const full = picking && state.ticked.size >= max;
  const sameOwner = new Set(state.repos.map((r) => r.repo.split('/')[0])).size === 1;
  const cells = state.repos.map((r) => {
    const on = state.ticked.has(r.repo);
    return `<label class="cell${full && !on ? ' off' : ''}"><input type="checkbox" name="member" value="${esc(r.repo)}"${on ? ' checked' : full ? ' disabled' : ''}>
      <span><b>${esc(sameOwner ? r.repo.split('/')[1] : r.repo)}</b><span class="muted small">${esc(facts(r, state.estimated))}</span>${r.description ? `<span class="muted small clamp">${esc(r.description)}</span>` : ''}</span></label>`;
  }).join('');
  const all = state.ticked.size >= Math.min(picking ? max : Infinity, state.repos.length);
  const note = state.scope === 'group' ? `The ${max} most recently pushed ones are analyzed.` : picking ? `Up to ${max}.` : '';
  return `<div class="card-head"><div><h3>Repositories</h3><p class="muted small">Tick the ones to include. ${note}</p></div>
    <div class="head-side"><b>${state.ticked.size} of ${state.repos.length} selected</b><button class="link-btn" type="button" id="toggleAll">${all ? 'Select none' : 'Select all'}</button></div></div>
    ${picking ? topControls(state.top, { max, person }) : ''}${state.notice ? `<p class="alert">${esc(state.notice)}</p>` : ''}
    <div class="cells">${cells || '<p class="muted">No public repository.</p>'}</div>`;
}

/**
 * Sections offered for a repository: the general ones, and those its code has content for (or already chosen).
 * @param {object} info - Section of the catalog.
 * @param {{recommended: string[], chosen: string[]}} row - Repository.
 * @returns {boolean} True to offer it.
 */
const offered = (info, row) => row.recommended.includes(info.id) || row.chosen.includes(info.id);

/**
 * Table of the sections of each repository: one row per repository, one column per section.
 * @param {{repo: string, status: 'ready'|'loading'|'auto'|'error', label?: string, error?: string, recommended?: string[], chosen?: string[]}[]} rows -
 *   Included repositories. 'auto': not read here, the build picks its sections.
 * @returns {string} HTML.
 */
export function sectionTable(rows) {
  if (!rows.length) return '<p class="muted">Tick a repository first.</p>';
  const ready = rows.filter((r) => r.status === 'ready');
  const columns = SECTIONS.filter((s) => isPerRepo(s) && (s.group === 'merged' ? rows.length > 1 : s.id === 'overview' || ready.some((r) => offered(s, r))));
  const cell = (r, s) => (offered(s, r)
    ? `<td><input type="checkbox" name="repoSection" data-repo="${esc(r.repo)}" value="${s.id}" aria-label="${esc(s.title)} of ${esc(r.repo)}"${r.chosen.includes(s.id) ? ' checked' : ''}></td>`
    : `<td class="muted" title="Nothing found for it in this repository">–</td>`);
  const pending = (r) => `<td class="muted pending" colspan="${columns.length}">${r.status === 'loading' ? 'Reading its files…'
    : `${r.status === 'error' ? esc(r.error) : 'Chosen automatically from its code'} <button class="link-btn" type="button" data-read="${esc(r.repo)}">${r.status === 'error' ? 'Try again' : 'Choose myself'}</button>`}</td>`;
  const body = rows.map((r) => `<tr><th scope="row">${esc(r.repo.split('/')[1])}${r.label ? `<span class="muted small">${esc(r.label)}</span>` : ''}</th>${r.status === 'ready' ? columns.map((s) => cell(r, s)).join('') : pending(r)}</tr>`).join('');
  return `<div class="section-table"><table><thead><tr><th>Repository</th>${columns.map((s) => `<th title="${esc(s.description)}">${esc(s.title)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
}
