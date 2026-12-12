/**
 * @file Renderer of the "Screens" section (data: scripts/analyzers/repo/screens.js).
 * One card per unit (screen + ViewModel), grouped by feature, with a name / feature filter.
 */

import { fmtDate } from '../core/dates.js';
import { esc, fmtNum } from '../core/format.js';
import { card, kpis, person, pill } from '../core/ui.js';
import { fileLink } from '../core/links.js';

/**
 * One file block of a unit card.
 * @param {string} kind - "Screen", "ViewModel"…
 * @param {object | null} f - File info, or null when the file does not exist.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function fileBlock(kind, f, page) {
  if (!f) return `<div class="file missing">No ${esc(kind)}</div>`;
  return `<div class="file"><span class="muted small">${esc(kind)} · ${fmtNum(f.lines)} lines</span>${fileLink(page, f.path)}
    ${f.created ? `<div class="small">${person(f.creator, page.people)}</div><div class="muted small">created ${fmtDate(f.created)} · ${fmtNum(f.commits)} commits</div>`
    : '<div class="muted small">older than the analyzed history (see limits.commits)</div>'}</div>`;
}

/**
 * HTML of the unit cards, grouped by feature.
 * @param {object[]} units - Units to show.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function unitCards(units, page) {
  const features = [...new Set(units.map((u) => u.feature))];
  return features.map((feature) => `<h3 class="feature-title">${esc(feature)}</h3><div class="units">${units.filter((u) => u.feature === feature).map((u) => `
    <div class="card unit"><h4>${esc(u.key)} ${u.tests.length ? pill(`${u.tests.length} tests`, 'ok') : pill('no tests', 'warn')}</h4>
      <div class="files">${fileBlock(u.screen?.path ? u.kind : 'screen', u.screen, page)}${fileBlock('ViewModel', u.viewModel, page)}</div></div>`).join('')}</div>`).join('')
    || '<div class="empty">No screen matches.</div>';
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const c = data.counts;
  el.innerHTML = `
    ${kpis([['Screens', c.units], ['With a ViewModel', c.paired], ['Screen only', c.screenOnly], ['ViewModel only', c.viewModelOnly], ['Features', data.features.length]])}
    ${card('Find a screen', '<input type="search" id="screens-filter" placeholder="Name or feature…" style="width:100%">', 'a unit is a screen and its ViewModel sharing the same name')}
    <div id="screens-list" class="stack"></div>`;
  const list = el.querySelector('#screens-list');
  const draw = (q = '') => {
    const needle = q.trim().toLowerCase();
    list.innerHTML = unitCards(data.units.filter((u) => !needle || `${u.key} ${u.feature}`.toLowerCase().includes(needle)), page);
  };
  el.querySelector('#screens-filter').addEventListener('input', (e) => draw(e.target.value));
  draw();
}
