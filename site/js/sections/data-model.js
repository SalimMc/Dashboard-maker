/**
 * @file Renderer of the "Data model" section (data: scripts/analyzers/repo/data-model.js).
 */

import { barChart } from '../core/charts.js';
import { fmtDate, periodLabels, perPeriod } from '../core/dates.js';
import { esc } from '../core/format.js';
import { barList, card, chartBox, kpis, person, pill, table } from '../core/ui.js';
import { fileLink } from '../core/links.js';

/**
 * Cards of the entities (tables, models), with their fields.
 * @param {object[]} entities - Entities.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function entityCards(entities, page) {
  if (!entities.length) return '';
  return `<div class="repo-grid">${entities.map((e) => `<div class="card"><div class="card-head"><h3>${esc(e.name)}</h3>${pill(e.source, 'info')}</div>
    ${fileLink(page, e.file)}
    ${table([{ label: 'Field' }, { label: 'Type' }], e.fields.slice(0, 30).map((f) => [esc(f.name), `<span class="muted">${esc(f.type)}</span>`]), 'Fields not read.')}</div>`).join('')}</div>`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const m = data.migrations;
  const latest = m.latest.map((x) => [fileLink(page, x.file), person(x.creator, page.people), fmtDate(x.created)]);
  el.innerHTML = `
    ${kpis([['Entities', data.entities.length], ['Collections', data.collections.length], ['Migrations', m.count]])}
    ${card('Technologies', `<div class="chips">${data.technologies.map((t) => pill(t, 'info')).join('') || '<span class="muted">None detected.</span>'}</div>`)}
    ${data.collections.length ? card('Collections', barList(data.collections.map((c) => ({ name: c.name, value: c.refs, text: `${c.refs} refs · ${c.files} files` }))), 'Firestore collections referenced in code') : ''}
    ${entityCards(data.entities, page)}
    ${m.count ? `${card(`Migrations added ${perPeriod()}`, chartBox('datamodel-migrations', true))}${card('Latest migrations', table([{ label: 'File' }, { label: 'By' }, { label: 'Added', num: true }], latest))}` : ''}
    ${!data.entities.length && !data.collections.length && !m.count ? card('Nothing found', '<p class="muted">No schema file, model, collection or migration was recognized.</p>') : ''}`;
  if (m.count) barChart('datamodel-migrations', periodLabels(m.weeks), [{ label: 'Migrations', data: m.added }]);
}
