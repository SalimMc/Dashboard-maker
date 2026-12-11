/**
 * @file Renderer of the "Routes & API" section (data: scripts/analyzers/repo/routes.js).
 */

import { esc, fmtDate } from '../core/format.js';
import { card, kpis, person, pill, table } from '../core/ui.js';
import { fileLink } from './code.js';

/** Pill color per HTTP method. */
const TONE = { GET: 'ok', POST: 'info', PUT: 'warn', PATCH: 'warn', DELETE: 'bad' };

/**
 * Rows of a file-based route table.
 * @param {object[]} routes - Pages or API routes.
 * @param {object} page - Page context.
 * @returns {string[][]} Table rows.
 */
const routeRows = (routes, page) => routes.map((r) => [`<code>${esc(r.route)}</code>`, fileLink(page, r.file), esc(r.framework), person(r.creator, page.people), fmtDate(r.created)]);

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const cols = [{ label: 'Route' }, { label: 'File' }, { label: 'Framework' }, { label: 'Created by' }, { label: 'Created', num: true }];
  const endpointRows = data.endpoints.map((e) => [pill(e.method, TONE[e.method] || ''), `<code>${esc(e.path)}</code>`, `${fileLink(page, e.file)}<span class="muted small">:${e.line}</span>`]);
  el.innerHTML = `
    ${kpis([['Pages', data.pages.length], ['API routes (files)', data.api.length], ['Endpoints in code', data.endpoints.length],
    ...Object.entries(data.methods).slice(0, 3).map(([m, n]) => [m, n])])}
    ${card('Pages', table(cols, routeRows(data.pages, page), 'No file-based pages found.'), 'from file-based routing')}
    ${card('API routes', table(cols, routeRows(data.api, page), 'No file-based API routes found.'))}
    ${card('Endpoints declared in code', table([{ label: 'Method' }, { label: 'Path' }, { label: 'Where' }], endpointRows, 'No endpoint declarations found.'),
    `scanned ${data.scanned} source files (Express, Flask, FastAPI, Django, Spring, Ktor, Laravel)`)}`;
}
