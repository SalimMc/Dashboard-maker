/**
 * @file Renderer of the "Overview" section (data: scripts/analyzers/repo/overview.js).
 */

import { doughnut } from '../core/charts.js';
import { fmtDate } from '../core/dates.js';
import { esc, fmtBytes, ago } from '../core/format.js';
import { card, chartBox, kpis, link, pill } from '../core/ui.js';

/**
 * Detected project type, frameworks and traits.
 * @param {object | null} d - Detection from data.json.
 * @returns {string} HTML.
 */
function detectionCard(d) {
  if (!d) return '';
  const traits = [d.traits.mvvm && 'MVVM', d.traits.tests && 'Tests', d.traits.ci && 'CI', d.traits.docker && 'Docker', ...d.traits.database].filter(Boolean);
  const forced = d.detectedType ? `<p class="muted small">Type set in the config (detected: ${esc(d.detectedType)}).</p>` : '';
  return card('Project type', `<h2>${esc(d.label)}</h2>
    <p class="muted">${pill(`${d.confidence} confidence`, d.confidence === 'high' ? 'ok' : 'warn')} ${esc(d.reasons.join(' · '))}</p>${forced}
    <div class="chips">${[...d.frameworks.map((f) => pill(f, 'info')), ...traits.map((t) => pill(t))].join('')}</div>`);
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context (detection, people, target…).
 * @returns {void}
 */
export function render(el, data, page) {
  const t = data.totals;
  const facts = [
    data.description && `<p>${esc(data.description)}</p>`,
    `<p class="muted small">Created ${fmtDate(data.created)} · last push ${ago(data.pushed)} · default branch <code>${esc(data.defaultBranch)}</code>
      ${data.license ? ` · ${esc(data.license)}` : ''}${data.archived ? ' · archived' : ''}</p>`,
    data.homepage && `<p>${link(data.homepage, data.homepage)}</p>`,
    data.topics.length && `<div class="chips">${data.topics.map((x) => pill(x)).join('')}</div>`,
  ].filter(Boolean).join('');
  el.innerHTML = `
    ${kpis([['Commits', t.commits], ['Contributors', t.contributors], ['Open pull requests', t.openPulls], ['Open issues', t.openIssues], ['Stars', data.stars], ['Files', t.files]])}
    <div class="grid2">${card('About', facts || '<p class="muted">No description.</p>', data.firstCommit ? `first commit ${fmtDate(data.firstCommit)}` : '')}${detectionCard(page.detection)}</div>
    ${card('Languages', chartBox('overview-langs', true), 'by bytes, as computed by GitHub')}`;
  const langs = data.languages.slice(0, 8);
  doughnut('overview-langs', langs.map((l) => `${l.language} (${fmtBytes(l.bytes)})`), langs.map((l) => l.bytes));
}
