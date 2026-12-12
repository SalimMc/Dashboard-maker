/**
 * @file Entry point of the setup page (setup.html).
 *
 * Steps: 1. the person types a target (one repository, a profile or organization, or several repositories) and
 * clicks Analyze -> probe.js reads it from the public API and detects the project types; for a profile they may
 * choose all its repositories, or pick some, instead; 2. they adjust type, sections and settings; 3. the page shows
 * the generated config and a link that opens GitHub's editor with it as a new file: one click on "Commit changes".
 * Reconfiguring (the dashboard's Reconfigure link) starts from the current config: step 1 is filled in and
 * analyzed at once, and step 2 shows the current choices. Everything happens in the browser: nothing is sent
 * anywhere except the read-only GitHub requests.
 */

import { $, $$, esc } from '../core/format.js';
import { initTheme } from '../core/theme.js';
import { buildConfig, DEFAULT_LIMITS, newFileUrl } from '../shared/config.js';
import { projectType } from '../shared/project-types.js';
import { parseTargets, targetLabel } from '../shared/targets.js';
import { chosenRepoSections, chosenTarget, limitPicks, readSettings } from './choices.js';
import { prefillOf, savedFor } from './current.js';
import { detectRepo, MAX_PROBED, probeCommitRepos, probeOrgRepos, probeRepo, probeRepos, probeUser } from './probe.js';
import { listedMembers, orgMembers, pickMembers, repoSectionsView, scopeChoice } from './group-views.js';
import { initialPicks, rankRepos } from './ranking.js';
import { errorsView, foundView, optionsStep, outputStep, targetStep } from './views.js';

/**
 * Page state: what the build told us (host, existing and current config) and what the person picked.
 * For a profile: `account` (GET /users), `scope` ('profile', 'group' or 'pick') and the repositories read for the
 * last two (`orgRepos`, `ranked`). `members`: repositories of a group whose sections are shown, with their detection.
 */
const state = { host: { repo: null, branch: 'main' }, exists: false, saved: null, target: null, detection: null, settings: null, account: null, scope: null, orgRepos: null, ranked: null, members: [] };

/**
 * Most repositories that can be picked: what this page can read again when reconfiguring, within the config's limit.
 * @returns {number} Limit.
 */
const maxPicks = () => Math.min(MAX_PROBED, state.saved?.limits.groupRepos ?? MAX_PROBED);

/**
 * Reads the choices from the form and writes the config text and the GitHub link.
 * @returns {void}
 */
function updateOutput() {
  if (state.scope === 'pick') limitPicks(maxPicks());
  const target = chosenTarget(state);
  const btn = $('#createBtn');
  $('#copyBtn').disabled = !target;
  if (!target) {
    btn.removeAttribute('href');
    $('#output').value = 'Tick at least one repository.';
    return;
  }
  const sections = $$('input[name=section]:checked').map((i) => i.value);
  const settings = { title: $('#title').value.trim() || null, timezone: $('#timezone').value.trim() || 'UTC' };
  if ($('#hideBots')) settings.hideBots = $('#hideBots').checked;
  const type = $('#projectType')?.value;
  const config = buildConfig({
    target, projectType: type && type !== state.detection?.detectedType ? type : null, sections, repoSections: chosenRepoSections(state, target), settings,
    limits: state.saved?.limits,
  });
  const text = `${JSON.stringify(config, null, 2)}\n`;
  $('#output').value = text;
  $('#title').placeholder = targetLabel(target);
  if (!state.host.repo) btn.removeAttribute('href');
  else btn.href = newFileUrl(state.host.repo, state.host.branch, text);
}

/**
 * Repositories of the current target, for step 2.
 * @param {object | null} saved - Current config when it is about the same target.
 * @returns {string} HTML, empty when the target is not a group.
 */
function membersView(saved) {
  if (state.target.kind !== 'group') return '';
  if (state.scope === 'pick') return pickMembers(state.ranked, state.target.repos, maxPicks());
  if (state.scope === 'group') return orgMembers(state.orgRepos, (saved?.limits ?? DEFAULT_LIMITS).groupRepos, saved?.target.exclude);
  return listedMembers(state.members, saved?.repoSections);
}

/**
 * Draws steps 2 and 3 for the current target and wires their events.
 * @returns {void}
 */
function drawOptions() {
  const t = state.target;
  const saved = savedFor(state.saved, t);
  $('#options').innerHTML = optionsStep(t, state.detection, state.settings, membersView(saved), saved?.sections ?? null) + outputStep(state.host, state.exists);
  $('#projectType')?.addEventListener('change', (e) => {
    state.detection = { ...state.detection, type: e.target.value, label: projectType(e.target.value).label };
    state.settings = readSettings();
    drawOptions(); // recommended sections depend on the type
  });
  $('#copyBtn').addEventListener('click', async () => {
    await navigator.clipboard.writeText($('#output').value);
    $('#copyBtn').textContent = 'Copied ✓';
  });
  updateOutput();
}

/**
 * Switches what is shown of a profile, reading its repositories the first time they are needed.
 * @param {'profile'|'group'|'pick'} scope - Chosen option.
 * @returns {Promise<void>} Resolves when step 2 is drawn again.
 */
async function changeScope(scope) {
  if ($('#title')) state.settings = readSettings();
  const { login, type } = state.account;
  if (scope !== 'profile') state.orgRepos ??= await probeOrgRepos(login);
  if (scope === 'pick') state.ranked ??= rankRepos(state.orgRepos, type === 'User' ? await probeCommitRepos(login) : []);
  if (scope === 'profile') state.target = { kind: 'user', login };
  else if (scope === 'group') state.target = { kind: 'group', org: login };
  else state.target = { kind: 'group', repos: initialPicks(state.ranked, state.saved?.target.repos || [], maxPicks()) };
  Object.assign(state, { scope, members: [] });
  drawOptions();
}

/**
 * Handles "Choose its sections": reads the repository, then replaces the button with its sections.
 * @param {HTMLButtonElement} button - The clicked button.
 * @returns {Promise<void>} Resolves when the sections, or the error, are shown.
 */
async function openSections(button) {
  const repo = button.dataset.sections;
  button.disabled = true;
  button.textContent = 'Reading…';
  try {
    const member = { repo, detection: (await detectRepo(repo)).detection };
    if (!button.isConnected) return; // step 2 was drawn again meanwhile
    state.members.push(member);
    button.parentElement.innerHTML = repoSectionsView(member, savedFor(state.saved, state.target)?.repoSections);
    updateOutput();
  } catch (err) {
    button.disabled = false;
    button.textContent = `${err.message} Try again`;
  }
}

/**
 * Reads a target from GitHub.
 * @param {object} target - Parsed target.
 * @returns {Promise<object>} Probe result for foundView().
 */
async function probe(target) {
  if (target.kind === 'repo') return probeRepo(target.repo);
  if (target.kind === 'user') return probeUser(target.login);
  state.members = await probeRepos(target.repos);
  return { members: state.members };
}

/**
 * Handles the Analyze button: parses the target, probes it, then shows the options.
 * @param {Event} event - Submit event.
 * @returns {Promise<void>} Resolves when the options are drawn or an error is shown.
 */
async function analyze(event) {
  event.preventDefault();
  const status = $('#status');
  const target = parseTargets($('#target').value);
  if (!target) {
    status.className = 'status bad';
    status.textContent = 'Use one GitHub repository or profile link, or several repository links separated by spaces.';
    return;
  }
  status.className = 'status muted';
  status.textContent = `Reading ${targetLabel(target)}…`;
  $('#options').innerHTML = '';
  Object.assign(state, { account: null, scope: null, orgRepos: null, ranked: null, members: [] });
  try {
    const found = await probe(target);
    const orgGroup = { kind: 'group', org: target.login };
    const scope = target.kind === 'user' && savedFor(state.saved, orgGroup) ? 'group' : 'profile';
    const saved = scope === 'group' ? savedFor(state.saved, orgGroup) : savedFor(state.saved, target);
    state.target = target;
    if (target.kind === 'user') Object.assign(state, { account: found.info, scope });
    state.detection = found.detection ? { ...found.detection, detectedType: found.detection.type } : null;
    if (state.detection && saved?.projectType) state.detection = { ...state.detection, type: saved.projectType, label: projectType(saved.projectType).label };
    const s = saved?.settings;
    state.settings = { title: s?.title || '', timezone: s?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', hideBots: s?.hideBots ?? true };
    status.innerHTML = foundView(target, found) + (target.kind === 'user' ? scopeChoice(target.login, scope) : '');
    if (scope === 'group') await changeScope('group');
    else drawOptions();
  } catch (err) {
    status.className = 'status bad';
    status.textContent = err.message;
  }
}

/**
 * Builds the page once data.json (written by the build) is known.
 * @param {object} data - data.json content, or a default when it cannot be loaded (local preview).
 * @returns {void}
 */
function start(data) {
  state.host = data.host || state.host;
  state.exists = Boolean(data.configured) || Boolean(data.errors?.length);
  state.saved = data.config || null;
  $('#main').innerHTML = `<div class="stack">${errorsView(data.errors)}${targetStep(prefillOf(data.config?.target || data.target))}<div id="options" class="stack"></div>
    ${state.host.repo ? '' : `<p class="muted small">Local preview: the dashboard repository is unknown, so only <b>Copy</b> works.</p>`}</div>`;
  $('#targetForm').addEventListener('submit', analyze);
  $('#status').addEventListener('change', (e) => {
    if (e.target.name !== 'scope') return;
    changeScope(e.target.value).catch((err) => $('#status').insertAdjacentHTML('beforeend', `<p class="status bad">${esc(err.message)}</p>`));
  });
  $('#options').addEventListener('click', (e) => e.target.dataset.sections && openSections(e.target));
  $('#options').addEventListener('input', (e) => e.target.id !== 'projectType' && updateOutput());
  $('#options').addEventListener('change', (e) => e.target.id !== 'projectType' && updateOutput());
  if (state.saved) $('#targetForm').requestSubmit(); // reconfiguring: show the current choices at once
}

initTheme($('#themeBtn'));
fetch('data.json', { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : {}))
  .catch(() => ({}))
  .then(start);
