/**
 * @file Reusable HTML pieces for the section renderers. Every function returns an HTML string; callers
 * insert it with innerHTML. Values coming from GitHub are escaped here, so renderers pass raw data.
 */

import { esc, fmtNum } from './format.js';

/**
 * A card with a title, an optional grey note and a body.
 * @param {string} title - Title (plain text).
 * @param {string} body - Body (HTML).
 * @param {string} [note] - Grey note next to the title (plain text).
 * @returns {string} HTML.
 */
export const card = (title, body, note = '') => `<div class="card"><div class="card-head"><h3>${esc(title)}</h3>${note ? `<span class="muted small">${esc(note)}</span>` : ''}</div>${body}</div>`;

/**
 * A red card explaining an error.
 * @param {string} title - Title.
 * @param {string} message - Error message (plain text).
 * @returns {string} HTML.
 */
export const errorCard = (title, message) => `<div class="card error"><div class="card-head"><h3>${esc(title)}</h3></div><p>${esc(message)}</p></div>`;

/**
 * Row of KPI tiles.
 * @param {[string, string | number, string?][]} items - [label, value, subtitle]; numbers are formatted.
 * @returns {string} HTML.
 */
export const kpis = (items) => `<div class="kpis">${items.map(([label, value, sub]) => `<div class="kpi"><div class="l">${esc(label)}</div>
  <div class="v">${typeof value === 'number' ? fmtNum(value) : esc(value)}</div>${sub ? `<div class="muted small">${esc(sub)}</div>` : ''}</div>`).join('')}</div>`;

/**
 * A table. Cells are HTML (escape data with esc() or use the helpers of this file).
 * @param {{label: string, num?: boolean}[]} columns - Headers; `num` right-aligns the column.
 * @param {string[][]} rows - Cell HTML per row.
 * @param {string} [empty='Nothing yet.'] - Text when there is no row.
 * @returns {string} HTML.
 */
export function table(columns, rows, empty = 'Nothing yet.') {
  if (!rows.length) return `<div class="empty">${esc(empty)}</div>`;
  const head = columns.map((c) => `<th class="${c.num ? 'n' : ''}">${esc(c.label)}</th>`).join('');
  const body = rows.map((r) => `<tr>${r.map((cell, i) => `<td class="${columns[i]?.num ? 'n' : ''}">${cell}</td>`).join('')}</tr>`).join('');
  return `<div class="table-box"><table class="table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/**
 * Link opening in a new tab.
 * @param {string} href - URL.
 * @param {string} label - Link text (plain text).
 * @returns {string} HTML.
 */
export const link = (href, label) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`;

/**
 * Avatar and name of a person, linked to their GitHub profile when known.
 * @param {string | null} login - Person identifier.
 * @param {Record<string, object>} people - Person records from data.json.
 * @returns {string} HTML.
 */
export function person(login, people = {}) {
  if (!login) return '<span class="muted">unknown</span>';
  const p = people[login] || { login, name: login };
  const img = p.avatar ? `<img class="avatar" src="${esc(p.avatar)}" alt="" loading="lazy">` : '';
  const inner = `${img}<span>${esc(p.name || login)}</span>`;
  return p.url ? `<a class="person" href="${esc(p.url)}" target="_blank" rel="noopener">${inner}</a>` : `<span class="person">${inner}</span>`;
}

/**
 * Small rounded tag.
 * @param {string} text - Tag text.
 * @param {''|'ok'|'bad'|'warn'|'info'} [tone=''] - Color.
 * @returns {string} HTML.
 */
export const pill = (text, tone = '') => `<span class="pill ${tone}">${esc(text)}</span>`;

/**
 * GitHub label with its own color.
 * @param {{name: string, color: string}} l - Label.
 * @returns {string} HTML.
 */
export const label = (l) => `<span class="label" style="color:#${esc(l.color)};border-color:#${esc(l.color)}">${esc(l.name)}</span>`;

/**
 * Horizontal bars, each a share of the biggest value.
 * @param {{name: string, value: number, text?: string}[]} rows - Bars, in display order.
 * @returns {string} HTML.
 */
export function barList(rows) {
  if (!rows.length) return '<div class="empty">Nothing yet.</div>';
  const max = Math.max(...rows.map((r) => r.value), 1);
  return `<div class="bar-list">${rows.map((r) => `<div class="row"><span class="mono">${esc(r.name)}</span>
    <div class="track"><div class="fill" style="width:${(r.value / max) * 100}%"></div></div><span class="muted small">${esc(r.text ?? fmtNum(r.value))}</span></div>`).join('')}</div>`;
}

/**
 * An empty canvas inside a box that gives it its height, for charts.js.
 * @param {string} id - Chart name, unique in the section.
 * @param {boolean} [short=false] - Smaller height.
 * @returns {string} HTML.
 */
export const chartBox = (id, short = false) => `<div class="chart-box${short ? ' short' : ''}"><canvas data-chart="${esc(id)}"></canvas></div>`;
