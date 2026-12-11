/**
 * @file Entry point of the setup page (setup.html).
 *
 * Steps: 1. the person types a target and clicks Analyze -> probe.js reads it from the public API and
 * detects the project type; 2. they adjust type, sections and settings; 3. the page shows the generated
 * dashboard.config.json and a link that opens GitHub's editor with it. Everything happens in the browser:
 * nothing is sent anywhere except the read-only GitHub requests.
 */

import { $, $$ } from '../core/format.js';
import { initTheme } from '../core/theme.js';
import { buildConfig, CONFIG_FILE, newFileUrl } from '../shared/config.js';
import { projectType } from '../shared/project-types.js';
import { parseTarget, targetLabel } from '../shared/targets.js';
import { probeRepo, probeUser } from './probe.js';
import { errorsView, foundView, optionsStep, outputStep, targetStep } from './views.js';

/** Page state: what the build told us (host, existing config) and what the person picked. */
const state = { host: { repo: null, branch: 'main' }, exists: false, target: null, detection: null, settings: null };

/**
 * Reads the choices from the form and writes the config text and the GitHub link.
 * @returns {void}
 */
function updateOutput() {
  const sections = $$('input[name=section]:checked').map((i) => i.value);
  const settings = { title: $('#title').value.trim() || null, timezone: $('#timezone').value.trim() || 'UTC' };
  if ($('#hideBots')) settings.hideBots = $('#hideBots').checked;
  const type = $('#projectType')?.value;
  const config = buildConfig({ target: state.target, projectType: type && type !== state.detection?.detectedType ? type : null, sections, settings });
  const text = `${JSON.stringify(config, null, 2)}\n`;
  $('#output').value = text;
  const btn = $('#createBtn');
  if (!state.host.repo) btn.removeAttribute('href');
  else btn.href = state.exists ? `https://github.com/${state.host.repo}/edit/${encodeURIComponent(state.host.branch)}/${CONFIG_FILE}` : newFileUrl(state.host.repo, state.host.branch, text);
}

/**
 * Draws steps 2 and 3 for the current target and wires their events.
 * @returns {void}
 */
function drawOptions() {
  $('#options').innerHTML = optionsStep(state.target, state.detection, state.settings) + outputStep(state.host, state.exists);
  $('#projectType')?.addEventListener('change', (e) => {
    state.detection = { ...state.detection, type: e.target.value, label: projectType(e.target.value).label };
    state.settings = { title: $('#title').value, timezone: $('#timezone').value, hideBots: $('#hideBots')?.checked ?? true };
    drawOptions(); // recommended sections depend on the type
  });
  $('#copyBtn').addEventListener('click', async () => {
    await navigator.clipboard.writeText($('#output').value);
    $('#copyBtn').textContent = 'Copied ✓';
  });
  updateOutput();
}

/**
 * Handles the Analyze button: parses the target, probes it, then shows the options.
 * @param {Event} event - Submit event.
 * @returns {Promise<void>} Resolves when the options are drawn or an error is shown.
 */
async function analyze(event) {
  event.preventDefault();
  const status = $('#status');
  const target = parseTarget($('#target').value);
  if (!target) {
    status.className = 'status bad';
    status.textContent = 'This is not a GitHub repository or profile link.';
    return;
  }
  status.className = 'status muted';
  status.textContent = `Reading ${targetLabel(target)}…`;
  $('#options').innerHTML = '';
  try {
    const probe = target.kind === 'repo' ? await probeRepo(target.repo) : await probeUser(target.login);
    state.target = target;
    state.detection = probe.detection ? { ...probe.detection, detectedType: probe.detection.type } : null;
    state.settings = { title: '', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', hideBots: true };
    status.innerHTML = foundView(target, probe);
    drawOptions();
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
  const prefill = data.target ? `https://github.com/${data.target.repo || data.target.login}` : '';
  $('#main').innerHTML = `<div class="stack">${errorsView(data.errors)}${targetStep(prefill)}<div id="options" class="stack"></div>
    ${state.host.repo ? '' : `<p class="muted small">Local preview: the dashboard repository is unknown, so only <b>Copy</b> works.</p>`}</div>`;
  $('#targetForm').addEventListener('submit', analyze);
  $('#options').addEventListener('input', (e) => e.target.id !== 'projectType' && updateOutput());
  $('#options').addEventListener('change', (e) => e.target.id !== 'projectType' && updateOutput());
}

initTheme($('#themeBtn'));
fetch('data.json', { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : {}))
  .catch(() => ({}))
  .then(start);
