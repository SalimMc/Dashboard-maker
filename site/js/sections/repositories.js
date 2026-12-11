/**
 * @file Renderer of the "Repositories" section (data: scripts/analyzers/user/repositories.js).
 */

import { barChart } from '../core/charts.js';
import { ago, esc, fmtNum } from '../core/format.js';
import { barList, card, chartBox, link, pill } from '../core/ui.js';

/**
 * Grid of repository cards.
 * @param {object[]} repos - Repositories.
 * @returns {string} HTML.
 */
function repoGrid(repos) {
  if (!repos.length) return '<div class="empty">No repository.</div>';
  return `<div class="repo-grid">${repos.map((r) => `<div class="card"><h3>${link(r.url, r.name)}</h3><p>${esc(r.description || 'No description.')}</p>
    <div class="chips">${r.language ? pill(r.language, 'info') : ''}${pill(`★ ${fmtNum(r.stars)}`)}${pill(`forks ${fmtNum(r.forks)}`)}${r.fork ? pill('fork') : ''}
    ${r.archived ? pill('archived', 'warn') : ''}<span class="muted small">pushed ${ago(r.pushed)}</span></div></div>`).join('')}</div>`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @returns {void}
 */
export function render(el, data) {
  el.innerHTML = `
    ${card('Most starred', repoGrid(data.starred), 'forks excluded')}
    ${card('Recently pushed', repoGrid(data.recent))}
    <div class="grid2">
      ${card('Repositories created per year', chartBox('repos-years', true))}
      ${card('Topics', barList(data.topics.map((t) => ({ name: t.topic, value: t.repos }))))}
    </div>`;
  barChart('repos-years', data.created.years, [{ label: 'Repositories', data: data.created.counts }]);
}
