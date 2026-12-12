/**
 * @file Renderer of the "Game content" section (data: scripts/analyzers/repo/game.js).
 */

import { doughnut } from '../core/charts.js';
import { fmtDate } from '../core/dates.js';
import { esc, fmtBytes, fmtNum } from '../core/format.js';
import { barList, card, chartBox, kpis, person, table } from '../core/ui.js';
import { fileLink } from '../core/links.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const scenes = data.scenes.map((s) => [esc(s.name), fileLink(page, s.file), person(s.creator, page.people), fmtDate(s.created), fmtNum(s.commits)]);
  const assetFiles = data.assets.reduce((n, a) => n + a.files, 0);
  el.innerHTML = `
    ${kpis([['Engine', data.engine || 'unknown'], ['Scenes', data.scenes.length], ['Asset files', assetFiles], ['Asset size', fmtBytes(data.totalAssetBytes)]])}
    <div class="grid2">
      ${card('Assets', chartBox('game-assets', true), 'files per category')}
      ${card('Scripts', barList(data.scripts.map((s) => ({ name: s.language, value: s.files, text: `${fmtNum(s.files)} files` }))))}
    </div>
    ${card('Scenes', table([{ label: 'Scene' }, { label: 'File' }, { label: 'Created by' }, { label: 'Created', num: true }, { label: 'Commits', num: true }], scenes, 'No scene found.'))}`;
  doughnut('game-assets', data.assets.map((a) => `${a.category} (${fmtBytes(a.bytes)})`), data.assets.map((a) => a.files));
}
