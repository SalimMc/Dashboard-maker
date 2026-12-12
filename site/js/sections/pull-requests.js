/**
 * @file Renderer of the "Pull requests" section (data: scripts/analyzers/repo/pull-requests.js): numbers and charts
 * that can be folded, then the board (pull-board.js).
 */

import { lineChart } from '../core/charts.js';
import { periodLabels, perPeriod } from '../core/dates.js';
import { ago, esc, fmtNum } from '../core/format.js';
import { fold, wireFolds } from '../core/fold.js';
import { count, t } from '../core/i18n.js';
import { itemLink } from '../core/links.js';
import { barList, card, chartBox, kpis, nameOf, person, pill, repoTag } from '../core/ui.js';
import { boardHtml, wireBoard } from './pull-board.js';

/**
 * "30 minutes", "3.5 hours" or "2.1 days".
 * @param {number | null} hours - Duration in hours.
 * @returns {string} Formatted duration.
 */
export function fmtHours(hours) {
  if (hours == null) return '—';
  if (hours === 0) return t('a few minutes');
  if (hours < 1) return count(Math.round(hours * 60), 'minute');
  return hours < 48 ? count(hours, 'hour') : count(Math.round((hours / 24) * 10) / 10, 'day');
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
  const open = data.open.map((p) => `<li>${itemLink(page, p)}${repoTag(p.repo)}${p.draft ? pill(t('draft')) : ''}${person(p.login, page.people)}<span class="muted small">${esc(ago(p.created))}</span></li>`).join('');
  el.innerHTML = `
    ${kpis([[t('Open'), counts.open, count(counts.draft, 'draft')], [t('Merged'), counts.merged], [t('Closed without merge'), counts.closedUnmerged], [t('Median time to merge'), fmtHours(data.medianHoursToMerge)]])}
    ${fold('pulls-overview', t('Overview'), `${card(perPeriod('Opened and merged'), chartBox('prs-weekly'))}
      <div class="grid2">
        ${card(t('Open pull requests'), `<ul class="list scroll">${open || `<li class="empty">${esc(t('No open pull request.'))}</li>`}</ul>`, fmtNum(counts.open))}
        ${card(t('Most merged'), barList(data.topMergers.map((m) => ({ name: nameOf(m.login, page.people), value: m.merged }))))}
      </div>`)}
    ${boardHtml(data.board, page)}`;
  lineChart('prs-weekly', periodLabels(data.weeks), [{ label: t('Opened'), data: data.opened }, { label: t('Merged'), data: data.merged }]);
  wireFolds(el);
  wireBoard(el, data.board, page);
}
