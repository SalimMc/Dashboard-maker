/**
 * @file HTML of the setup page steps. Pure functions returning strings; js/setup/main.js wires the events.
 */

import { esc, fmtNum } from '../core/format.js';
import { CONFIG_DIR } from '../shared/config.js';
import { PROJECT_TYPES } from '../shared/project-types.js';
import { sectionsFor } from '../shared/sections.js';
import { targetLabel } from '../shared/targets.js';

/**
 * Card listing the errors of an existing but invalid config.
 * @param {string[]} errors - Messages from the build.
 * @returns {string} HTML, empty when there is no error.
 */
export function errorsView(errors) {
  if (!errors?.length) return '';
  return `<div class="card errors"><h3>Your configuration has problems</h3><ul>${errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>
    <p class="muted">Fix the file on GitHub, or make a new configuration below.</p></div>`;
}

/**
 * Step 1: the target input.
 * @param {string} value - Prefilled value.
 * @returns {string} HTML.
 */
export const targetStep = (value) => `<div class="card step"><div class="step-num">1</div><div>
  <h3>What should the dashboard show?</h3>
  <p class="muted">Paste the link of a <b>public repository</b> (github.com/owner/name), of a <b>profile or organization</b>
  (github.com/name), or <b>several repository links</b> separated by spaces to follow them together.</p>
  <form class="target-row" id="targetForm"><input type="text" id="target" placeholder="https://github.com/owner/repository  https://github.com/owner/other" value="${esc(value)}" autocomplete="off">
  <button class="btn primary" type="submit">Analyze</button></form><div class="status muted" id="status"></div></div></div>`;

/**
 * Summary of what was found.
 * @param {object} target - Parsed target.
 * @param {object} probe - Result of probeRepo(), probeUser() or, for a group of listed repositories, { members }.
 * @returns {string} HTML.
 */
export function foundView(target, probe) {
  if (target.kind === 'group') return `<b>${target.repos.length} repositories</b> · ${esc(probe.members.map((m) => `${m.repo.split('/')[1]}: ${m.detection.label}`).join(' · '))}`;
  const i = probe.info;
  if (target.kind === 'user') return `<b>${esc(i.name || i.login)}</b> · ${esc(i.type)} · ${fmtNum(i.public_repos)} public repositories`;
  const d = probe.detection;
  return `<b>${esc(i.full_name)}</b> · ★ ${fmtNum(i.stargazers_count)} · detected <b>${esc(d.label)}</b> (${esc(d.confidence)} confidence${d.reasons.length ? `: ${esc(d.reasons.join(', '))}` : ''})
    ${probe.truncated ? '<br><span class="muted small">Very large repository: only part of the file list was read.</span>' : ''}`;
}

/**
 * One checkbox of the section list.
 * @param {object} s - Section with isRecommended.
 * @param {boolean} checked - Initial state.
 * @returns {string} HTML.
 */
const sectionCheck = (s, checked) => `<label class="check${s.isRecommended ? '' : ' other'}"><input type="checkbox" name="section" value="${esc(s.id)}"${checked ? ' checked' : ''}>
  <span><b>${esc(s.title)}</b><span class="muted small">${esc(s.description)}</span></span></label>`;

/**
 * Step 2: project type, sections and settings.
 * @param {object} target - Parsed target.
 * @param {object | null} detection - Detection (repositories only), with `type` possibly changed by the person.
 * @param {{title: string, timezone: string, hideBots: boolean}} settings - Current settings.
 * @param {string} [members] - HTML of the group members (group-views.js), for group targets.
 * @param {string[] | null} [chosen] - Sections of the current config when reconfiguring; null: the recommended ones.
 * @returns {string} HTML.
 */
export function optionsStep(target, detection, settings, members = '', chosen = null) {
  const sections = sectionsFor(target.kind, detection);
  const recommended = sections.filter((s) => s.isRecommended);
  const others = sections.filter((s) => !s.isRecommended);
  const typeSelect = target.kind === 'repo' ? `<label>Project type<select id="projectType">${PROJECT_TYPES.map((t) => `<option value="${t.id}"${t.id === detection.type ? ' selected' : ''}>${esc(t.label)}</option>`).join('')}</select></label>` : '';
  return `<div class="card step"><div class="step-num">2</div><div>
    <h3>Choose what to show</h3>
    <div class="settings">${typeSelect}
      <label>Title (optional)<input type="text" id="title" value="${esc(settings.title)}" placeholder="${esc(targetLabel(target))}"></label>
      <label>Time zone<input type="text" id="timezone" value="${esc(settings.timezone)}"></label>
      ${target.kind !== 'user' ? `<label>Bots<span><input type="checkbox" id="hideBots"${settings.hideBots ? ' checked' : ''}> hide bots from rankings</span></label>` : ''}
    </div>
    <div class="checks">${recommended.map((s) => sectionCheck(s, chosen ? chosen.includes(s.id) : true)).join('')}</div>
    ${others.length ? `<p class="muted small">Other sections (probably empty for this project):</p><div class="checks">${others.map((s) => sectionCheck(s, Boolean(chosen?.includes(s.id)))).join('')}</div>` : ''}
    ${members}
  </div></div>`;
}

/**
 * Step 3: the generated config and how to commit it.
 * @param {{repo: string | null, branch: string}} host - Repository hosting the dashboard.
 * @param {boolean} exists - Whether a config already exists (reconfiguring).
 * @returns {string} HTML.
 */
export function outputStep(host, exists) {
  const where = host.repo ? `<b>${esc(host.repo)}</b>` : 'your dashboard repository';
  return `<div class="card step"><div class="step-num">3</div><div>
    <h3>Save it in ${where}</h3>
    <p class="muted">Click <b>${exists ? 'Save the changes on GitHub' : 'Create the file on GitHub'}</b>: GitHub opens with the file ready,
    click <b>Commit changes</b> on the <code>${esc(host.branch)}</code> branch. Nothing to copy: each save is a new file of
    <code>${CONFIG_DIR}/</code>, and the newest one is used${exists ? ' (you may delete the older ones)' : ''}. The workflow then builds your
    dashboard (2 to 5 minutes); reload the page afterwards.</p>
    <textarea id="output" rows="12" readonly></textarea>
    <div class="actions"><a class="btn primary" id="createBtn" target="_blank" rel="noopener">${exists ? 'Save the changes on GitHub' : 'Create the file on GitHub'}</a>
    <button class="btn" id="copyBtn" type="button">Copy</button></div></div></div>`;
}
