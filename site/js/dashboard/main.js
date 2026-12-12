/**
 * @file Entry point of the dashboard page (index.html).
 *
 * Loads data.json, then:
 *   - not configured  -> redirects to setup.html;
 *   - fatal error     -> shows it (repository not found, too big…);
 *   - otherwise       -> shows the section named in the URL hash (#code), or the first one. Tabs and the
 *                        "By repository" page are described in tabs.js.
 * Only the open section is in the page: it is drawn when it opens, and again when the theme changes. A section
 * with a `repo` is rendered as if the dashboard were about that repository.
 */

import { RENDERERS } from '../sections/index.js';
import { drawIn } from '../core/charts.js';
import { fmtDateTime, setDateStyle } from '../core/dates.js';
import { $, ago } from '../core/format.js';
import { defaultTitle, pictureOf, showPicture } from '../core/identity.js';
import { initTheme } from '../core/theme.js';
import { errorCard } from '../core/ui.js';
import { targetLabel, targetUrl } from '../shared/targets.js';
import { repoNav, resolveHash, tabLinks } from './tabs.js';

/**
 * Page context of a section: those of one repository see it as the target.
 * @param {object} section - Entry of data.sections.
 * @param {object} page - Page context of the dashboard.
 * @returns {object} Page context for the renderer.
 */
const pageFor = (section, page) => (section.repo ? { ...page, target: { kind: 'repo', repo: section.repo }, detection: section.detection || null } : page);

/**
 * Renders one section into an element, catching renderer errors so one bad section never blanks the page.
 * @param {HTMLElement} el - Element to fill.
 * @param {object} section - Entry of data.sections.
 * @param {object} page - Page context.
 * @returns {void}
 */
function renderSection(el, section, page) {
  if (section.error) {
    el.innerHTML = errorCard(`${section.title} could not be built`, section.error);
    return;
  }
  try {
    drawIn(el);
    RENDERERS[section.id].render(el, section.data, pageFor(section, page));
  } catch (err) {
    console.error(err);
    el.innerHTML = errorCard(`${section.title} could not be displayed`, err.message);
  }
}

/**
 * Shows what the URL hash names.
 * @param {object} data - data.json content.
 * @param {object} page - Page context.
 * @returns {void}
 */
function show(data, page) {
  const { tab, section } = resolveHash(data.sections, location.hash.slice(1));
  $('#tabs').innerHTML = tabLinks(data.sections, tab);
  if (!section) {
    $('#main').innerHTML = '<p class="loading">No section is selected. Use Reconfigure to pick some.</p>';
    return;
  }
  $('#main').innerHTML = `${section.repo ? `<div class="repo-nav">${repoNav(data.sections, section)}</div>` : ''}<section class="stack" id="section"></section>`;
  renderSection($('#section'), section, page);
}

/**
 * Builds the page from data.json.
 * @param {object} data - data.json content.
 * @returns {void}
 */
function build(data) {
  setDateStyle(data.settings);
  const title = data.settings.title || defaultTitle(data.target, data.settings);
  document.title = `${title} · Dashboard`;
  $('#title').textContent = title;
  showPicture(pictureOf(data.target, data.settings));
  const label = targetLabel(data.target);
  Object.assign($('#targetLink'), { href: targetUrl(data.target), textContent: label === title ? 'View on GitHub' : label });
  Object.assign($('#updated'), { textContent: `updated ${ago(data.generatedAt)}`, title: fmtDateTime(data.generatedAt) });
  if (data.fatal) {
    initTheme($('#themeBtn'));
    $('#main').innerHTML = errorCard('The dashboard could not be built', data.fatal);
    return;
  }
  const page = { target: data.target, host: data.host, settings: data.settings, detection: data.detection, people: data.people || {} };
  window.addEventListener('hashchange', () => show(data, page));
  initTheme($('#themeBtn'), () => show(data, page)); // redraw with the new theme colors
  show(data, page);
}

fetch('data.json', { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`data.json: HTTP ${r.status}`))))
  .then((data) => (data.configured ? build(data) : location.replace('setup.html')))
  .catch((err) => {
    $('#main').innerHTML = errorCard('Could not load the dashboard', err.message);
  });
