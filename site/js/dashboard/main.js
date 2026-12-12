/**
 * @file Entry point of the dashboard page (index.html).
 *
 * Loads data.json, then:
 *   - not configured  -> redirects to setup.html;
 *   - fatal error     -> shows it (repository not found, too big…);
 *   - otherwise       -> builds one tab per section and renders a section the first time its tab opens
 *                        (charts need a visible canvas). The open tab is kept in the URL hash (#code).
 * Per-repository tabs of a group dashboard have a `key` (unique) and a `repo`: they are rendered as if the
 * dashboard were about that repository.
 */

import { RENDERERS } from '../sections/index.js';
import { $, ago, esc } from '../core/format.js';
import { initTheme } from '../core/theme.js';
import { errorCard } from '../core/ui.js';
import { targetLabel, targetUrl } from '../shared/targets.js';

const rendered = new Set();

/**
 * Unique key of a section entry, used for its tab, its element and the URL hash.
 * @param {object} section - Entry of data.sections.
 * @returns {string} The key.
 */
const keyOf = (section) => section.key || section.id;

/**
 * Page context of a section: per-repository tabs of a group see their own repository as the target.
 * @param {object} section - Entry of data.sections.
 * @param {object} page - Page context of the dashboard.
 * @returns {object} Page context for the renderer.
 */
const pageFor = (section, page) => (section.repo ? { ...page, target: { kind: 'repo', repo: section.repo } } : page);

/**
 * Renders one section into its element, catching renderer errors so one bad section never blanks the page.
 * @param {object} section - Entry of data.sections.
 * @param {object} page - Page context.
 * @returns {void}
 */
function renderSection(section, page) {
  const el = document.getElementById(`tab-${keyOf(section)}`);
  if (section.error) {
    el.innerHTML = errorCard(`${section.title} could not be built`, section.error);
    return;
  }
  try {
    RENDERERS[section.id].render(el, section.data, pageFor(section, page));
  } catch (err) {
    console.error(err);
    el.innerHTML = errorCard(`${section.title} could not be displayed`, err.message);
  }
}

/**
 * Shows the tab named in the URL hash (or the first one), rendering it on first display.
 * @param {object} data - data.json content.
 * @param {object} page - Page context.
 * @returns {void}
 */
function showTab(data, page) {
  const wanted = location.hash.slice(1);
  const current = data.sections.find((s) => keyOf(s) === wanted) || data.sections[0];
  for (const s of data.sections) {
    document.getElementById(`tab-${keyOf(s)}`).hidden = s !== current;
    document.querySelector(`#tabs a[href="#${CSS.escape(keyOf(s))}"]`).classList.toggle('on', s === current);
  }
  if (current && !rendered.has(keyOf(current))) {
    rendered.add(keyOf(current));
    renderSection(current, page);
  }
}

/**
 * Builds the page from data.json.
 * @param {object} data - data.json content.
 * @returns {void}
 */
function build(data) {
  const label = targetLabel(data.target);
  const title = data.settings.title || label;
  document.title = `${title} · Dashboard`;
  $('#title').textContent = title;
  Object.assign($('#targetLink'), { href: targetUrl(data.target), textContent: label });
  $('#updated').textContent = `updated ${ago(data.generatedAt)}`;
  if (data.fatal) {
    $('#main').innerHTML = errorCard('The dashboard could not be built', data.fatal);
    return;
  }
  const page = { target: data.target, host: data.host, settings: data.settings, detection: data.detection, people: data.people || {} };
  $('#tabs').innerHTML = data.sections.map((s) => `<a href="#${esc(keyOf(s))}">${esc(s.title)}</a>`).join('');
  $('#main').innerHTML = data.sections.map((s) => `<section class="tab stack" id="tab-${esc(keyOf(s))}" hidden></section>`).join('');
  window.addEventListener('hashchange', () => showTab(data, page));
  initTheme($('#themeBtn'), () => {
    rendered.clear(); // redraw with the new theme colors
    showTab(data, page);
  });
  showTab(data, page);
}

fetch('data.json', { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`data.json: HTTP ${r.status}`))))
  .then((data) => (data.configured ? build(data) : location.replace('setup.html')))
  .catch((err) => {
    $('#main').innerHTML = errorCard('Could not load the dashboard', err.message);
  });
