/**
 * @file Renderer of the "Notebooks" section (data: scripts/analyzers/repo/notebooks.js).
 */

import { ago, esc, fmtBytes, fmtNum } from '../core/format.js';
import { card, kpis, person, table } from '../core/ui.js';
import { fileLink } from '../core/links.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const t = data.totals;
  const rows = data.notebooks.map((n) => [fileLink(page, n.path), fmtNum(n.cells), fmtNum(n.code), fmtNum(n.markdown), esc(n.kernel || '—'), person(n.creator, page.people), ago(n.lastModified)]);
  const files = data.data.map((d) => [esc(d.format), fmtNum(d.files), fmtBytes(d.bytes)]);
  el.innerHTML = `
    ${kpis([['Notebooks', t.notebooks], ['Cells', t.cells], ['Code cells', t.code], ['Markdown cells', t.markdown]])}
    ${card('Notebooks', table([{ label: 'Notebook' }, { label: 'Cells', num: true }, { label: 'Code', num: true }, { label: 'Markdown', num: true },
    { label: 'Kernel' }, { label: 'Created by' }, { label: 'Last change', num: true }], rows, 'No notebook.'), 'most recently changed first')}
    ${card('Data files', table([{ label: 'Format' }, { label: 'Files', num: true }, { label: 'Size', num: true }], files, 'No data file in the repository.'))}`;
}
