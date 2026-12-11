/**
 * @file Renderer of the "Code" section (data: scripts/analyzers/repo/code.js).
 */

import { doughnut } from '../core/charts.js';
import { ago, esc, fmtNum } from '../core/format.js';
import { barList, card, chartBox, kpis, table } from '../core/ui.js';

/**
 * Link to a file on GitHub.
 * @param {object} page - Page context (target, detection).
 * @param {string} path - Repository-relative path.
 * @returns {string} HTML.
 */
export const fileLink = (page, path) => `<a class="mono" href="https://github.com/${esc(page.target.repo)}/blob/HEAD/${esc(path)}" target="_blank" rel="noopener">${esc(path)}</a>`;

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const testShare = data.lines ? Math.round((data.testLines / data.lines) * 100) : 0;
  const hot = data.hotspots.map((h) => [fileLink(page, h.path), `<b>${h.score}</b>`, fmtNum(h.commits), fmtNum(h.lines), ago(h.last)]);
  const big = data.biggest.map((b) => [fileLink(page, b.path), fmtNum(b.lines)]);
  el.innerHTML = `
    ${kpis([['Source files', data.files], ['Lines', data.lines], ['Test files', data.testFiles], ['Share of test lines', `${testShare}%`]])}
    <div class="grid2">
      ${card('Lines per language', chartBox('code-langs', true))}
      ${card('Lines per folder', barList(data.folders.map((f) => ({ name: f.folder, value: f.lines, text: `${fmtNum(f.lines)} lines` }))), data.folderBase ? `in ${data.folderBase}, tests excluded` : 'tests excluded')}
    </div>
    ${card('Hotspots', table([{ label: 'File' }, { label: 'Score', num: true }, { label: 'Commits', num: true }, { label: 'Lines', num: true }, { label: 'Last change', num: true }], hot),
    'changed often and recently: each commit counts half as much every 30 days')}
    ${card('Biggest files', table([{ label: 'File' }, { label: 'Lines', num: true }], big))}`;
  const langs = data.languages.slice(0, 8);
  doughnut('code-langs', langs.map((l) => l.language), langs.map((l) => l.lines));
}
