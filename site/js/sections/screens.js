/**
 * @file Renderer of the "Screens" section (data: scripts/analyzers/repo/screens.js).
 * One card per unit (screen + ViewModel), grouped by feature, with a name / feature filter.
 */

import { fmtDate } from '../core/dates.js';
import { esc } from '../core/format.js';
import { count, t } from '../core/i18n.js';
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
  if (!f) return `<div class="file missing">${esc(t('No {kind}', { kind: t(kind) }))}</div>`;
  return `<div class="file"><span class="muted small">${esc(t(kind))} · ${esc(count(f.lines, 'line'))}</span>${fileLink(page, f.path)}
    ${f.created ? `<div class="small">${person(f.creator, page.people)}</div><div class="muted small">${esc(t('Created {date}', { date: fmtDate(f.created) }))} · ${esc(count(f.commits, 'commit'))}</div>`
    : `<div class="muted small">${esc(t('older than the analyzed history (see limits.commits)'))}</div>`}</div>`;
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
    <div class="card unit"><h4>${esc(u.key)} ${u.tests.length ? pill(count(u.tests.length, 'test'), 'ok') : pill(t('no tests'), 'warn')}</h4>
      <div class="files">${fileBlock(u.screen?.path ? u.kind : 'Screen', u.screen, page)}${fileBlock('ViewModel', u.viewModel, page)}</div></div>`).join('')}</div>`).join('')
    || `<div class="empty">${esc(t('No screen matches.'))}</div>`;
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
    ${kpis([[t('Screens'), c.units], [t('With a ViewModel'), c.paired], [t('Screen only'), c.screenOnly], [t('ViewModel only'), c.viewModelOnly], [t('Features'), data.features.length]])}
    ${card(t('Find a screen'), `<input type="search" id="screens-filter" placeholder="${esc(t('Name or feature…'))}" style="width:100%">`, t('a unit is a screen and its ViewModel sharing the same name'))}
    <div id="screens-list" class="stack"></div>`;
  const list = el.querySelector('#screens-list');
  const draw = (q = '') => {
    const needle = q.trim().toLowerCase();
    list.innerHTML = unitCards(data.units.filter((u) => !needle || `${u.key} ${u.feature}`.toLowerCase().includes(needle)), page);
  };
  el.querySelector('#screens-filter').addEventListener('input', (e) => draw(e.target.value));
  draw();
}
