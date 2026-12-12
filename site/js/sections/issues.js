/**
 * @file Renderer of the "Issues" section (data: scripts/analyzers/repo/issues.js): numbers and charts, then what each
 * person has to do and did during the period.
 */

import { lineChart } from '../core/charts.js';
import { fmtDate, periodLabels, perPeriod, thisPeriod } from '../core/dates.js';
import { ago, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { itemLink } from '../core/links.js';
import { barList, card, chartBox, kpis, label, person, repoTag } from '../core/ui.js';

/**
 * Titled list of issues, scrolling when it is long.
 * @param {string} title - Title.
 * @param {string} tone - "info" or "ok".
 * @param {object[]} issues - Compact issues (scripts/lib/items.js).
 * @param {object} page - Page context.
 * @returns {string} HTML; empty without issues.
 */
const issueBox = (title, tone, issues, page) => (issues.length ? `<div class="issue-box ${tone}"><h4>${esc(title)}<span class="pill">${fmtNum(issues.length)}</span></h4>
  <ul class="list">${issues.map((i) => `<li>${itemLink(page, i)}${repoTag(i.repo)}${i.labels.map(label).join('')}</li>`).join('')}</ul></div>` : '');

/**
 * Columns of the issues per person.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function perPerson(data, page) {
  const columns = data.people.map((p) => `<section class="card person-issues"><h3>${person(p.login, page.people)}</h3>
    ${issueBox(t('Assigned now'), 'info', p.assigned, page)}${issueBox(thisPeriod('Closed'), 'ok', p.solved, page)}</section>`);
  if (data.unassigned.length) columns.push(`<section class="card person-issues"><h3>${esc(t('Nobody'))}</h3>${issueBox(t('Not assigned'), '', data.unassigned, page)}</section>`);
  return `<div class="part"><h2>${esc(t('Issues per person'))}</h2><span class="muted small">${esc(t('assigned now · closed since {date}', { date: fmtDate(data.since) }))}</span></div>
    ${columns.length ? `<div class="people-board">${columns.join('')}</div>` : `<div class="card"><p class="empty">${esc(t('No issue is assigned, and none was closed in this period.'))}</p></div>`}`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context (people…).
 * @returns {void}
 */
export function render(el, data, page) {
  const { counts } = data;
  const open = data.open.map((i) => `<li>${itemLink(page, i)}${repoTag(i.repo)}${i.labels.map(label).join('')}${i.assignees.map((a) => person(a, page.people)).join('')}
    <span class="muted small">${esc(ago(i.created))}</span></li>`).join('');
  const labels = data.labels.map((l) => ({ name: l.name, value: l.total, text: t('{open} open / {total}', { open: fmtNum(l.open), total: fmtNum(l.total) }) }));
  el.innerHTML = `
    ${kpis([[t('Open'), counts.open], [t('Completed'), counts.completed], [t('Not planned'), counts.notPlanned], [t('Median time to close'), data.medianDaysToClose == null ? '—' : count(data.medianDaysToClose, 'day')]])}
    ${card(perPeriod('Opened and closed'), chartBox('issues-weekly'))}
    <div class="grid2">
      ${card(t('Open issues'), `<ul class="list scroll">${open || `<li class="empty">${esc(t('No open issue.'))}</li>`}</ul>`, fmtNum(counts.open))}
      ${card(t('Labels'), barList(labels))}
    </div>
    ${perPerson(data, page)}`;
  lineChart('issues-weekly', periodLabels(data.weeks), [{ label: t('Opened'), data: data.opened }, { label: t('Closed'), data: data.closed }]);
}
