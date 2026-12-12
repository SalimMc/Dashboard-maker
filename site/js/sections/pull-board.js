/**
 * @file Board of the "Pull requests" section (data: scripts/lib/pull-board.js): who reviewed and merged during the
 * period, filters, and one column per review state with a card per pull request.
 */

import { fmtDate, thisPeriod } from '../core/dates.js';
import { $, $$, ago, esc, fmtNum } from '../core/format.js';
import { filterSelect, repoFilter } from '../core/filters.js';
import { fold, foldRest } from '../core/fold.js';
import { count, later, t } from '../core/i18n.js';
import { itemLink } from '../core/links.js';
import { avatar, label, lineChange, nameOf, person, pill, repoTag } from '../core/ui.js';

const DAY_MS = 86400000;
/** Text and pill tone of each level of effort. */
const EFFORT = { easy: [later('easy review'), 'ok'], medium: [later('medium review'), 'warn'], hard: [later('hard review'), 'bad'] };
/** Per state of a reviewer: mark, pill tone and meaning. */
const REVIEW = { approved: ['✓', 'ok', later('approved')], changes: ['✗', 'bad', later('asked for changes')], commented: ['…', '', later('commented')], requested: ['⏳', 'warn', later('has to review')] };
const CHECKS = { ok: ['CI ✓', 'ok', later('Checks passed')], bad: ['CI ✗', 'bad', later('Checks failed')], pending: ['CI …', 'warn', later('Checks running')] };

/**
 * Estimated difficulty of the review, with the reason in a tooltip.
 * @param {{level: string, lines: number, folders: number, sensitive: boolean}} effort - scripts/lib/review-effort.js.
 * @returns {string} HTML.
 */
function effortTag(effort) {
  const [text, tone] = EFFORT[effort.level];
  const why = [t('about {lines} to read', { lines: count(effort.lines, 'line') }), count(effort.folders, 'folder'), effort.sensitive && t('touches something sensitive')].filter(Boolean).join(' · ');
  return `<span title="${esc(`${t('Estimated review effort')}: ${why}`)}">${pill(t(text), tone)}</span>`;
}

/**
 * Card of a pull request.
 * @param {object} c - Entry of board.cards.
 * @param {object} page - Page context.
 * @param {number} staleDays - Days without activity after which it is stale.
 * @returns {string} HTML.
 */
function pullCard(c, page, staleDays) {
  const stale = isStale(c, staleDays);
  const checks = CHECKS[c.checks];
  const reviewers = c.reviewers.map(({ login, state }) => {
    const [mark, tone, meaning] = REVIEW[state];
    return `<span class="pill ${tone}" title="${esc(`${nameOf(login, page.people)}: ${t(meaning)}`)}">${avatar(login, page.people) || `<bdi>${esc(login)}</bdi>`} ${mark}</span>`;
  }).join('');
  return `<article class="pull${stale ? ' stale' : ''}">${itemLink(page, c)}
    <div class="chips">${repoTag(c.repo)}${c.effort ? effortTag(c.effort) : ''}${c.merged ? pill(t('merged'), 'info') : ''}</div>
    <div class="muted small line">${person(c.login, page.people)} · ${esc(t('opened {when}', { when: ago(c.created) }))}</div>
    <div class="muted small line">${stale ? pill(t('idle, {when}', { when: ago(c.updated) }), 'warn') : esc(t('updated {when}', { when: ago(c.updated) }))}
      ${checks ? `<span title="${esc(t(checks[2]))}">${pill(checks[0], checks[1])}</span>` : ''}${c.files == null ? '' : `${lineChange(c.add, c.del)} · ${esc(count(c.files, 'file'))}`}</div>
    ${c.labels.length ? `<div class="chips">${c.labels.map(label).join('')}</div>` : ''}
    <div class="reviewers muted small">${esc(t('Reviewers:'))} ${reviewers || esc(t('none yet'))}</div></article>`;
}

/**
 * Whether an open pull request has had no activity for too long.
 * @param {object} c - Card.
 * @param {number} days - Days allowed.
 * @returns {boolean} True when it is stale.
 */
const isStale = (c, days) => !c.merged && Date.now() - Date.parse(c.updated) > days * DAY_MS;

/**
 * People who reviewed or merged, with the lines concerned.
 * @param {string} title - Title.
 * @param {object[]} rows - board.reviewed or board.merged.
 * @param {string} tone - Pill tone of the total.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
const peopleList = (title, rows, tone, page) => `<div><h3>${esc(title)} ${pill(fmtNum(rows.reduce((n, r) => n + r.pulls, 0)), tone)}</h3>
  ${rows.length ? foldRest(rows, (part) => `<ul class="list">${part.map((r) => `<li>${person(r.login, page.people)}<span class="muted small grow">${esc(count(r.pulls, 'pull request'))}</span>${lineChange(r.add, r.del)}</li>`).join('')}</ul>`) : `<p class="empty">${esc(t('Nobody yet.'))}</p>`}</div>`;

/**
 * Filter by person.
 * @param {string} id - Id of the selector.
 * @param {string} all - Text of the first option.
 * @param {string[]} logins - People.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
const peopleFilter = (id, all, logins, page) => filterSelect(id, all, [...new Set(logins)].filter(Boolean).sort().map((login) => [login, nameOf(login, page.people)]));

/**
 * The board; wire it with wireBoard().
 * @param {object} board - data.board.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
export function boardHtml(board, page) {
  const since = t('since {date}', { date: fmtDate(board.since) });
  return `${fold('pulls-done', thisPeriod('Reviewed and merged'), `<div class="grid2">${peopleList(thisPeriod('Reviewed'), board.reviewed, 'info', page)}
      ${peopleList(thisPeriod('Merged'), board.merged, 'ok', page)}</div>`, { note: since, card: true })}
    ${board.reviewsKnown ? '' : `<p class="muted small">${esc(t('Reviews and checks could not be read during this build: every open pull request is shown as waiting for a review.'))}</p>`}
    <div class="toolbar">${repoFilter('pull-repo', page)}
      ${peopleFilter('pull-author', t('All authors'), board.cards.map((c) => c.login), page)}
      ${peopleFilter('pull-reviewer', t('All reviewers'), board.cards.flatMap((c) => c.reviewers.map((r) => r.login)), page)}
      <label class="check"><input type="checkbox" id="pull-stale"> ${esc(t('Stale only ({days} without activity)', { days: `> ${count(board.staleDays, 'day')}` }))}</label></div>
    <div class="kanban" id="pull-board"></div>`;
}

/**
 * Fills the columns and wires the filters.
 * @param {HTMLElement} el - Section element.
 * @param {object} board - data.board.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function wireBoard(el, board, page) {
  const columns = [['draft', t('Draft')], ['review', t('Needs review')], ['changes', t('Changes requested')],
    ['approved', t('Approved'), t('open, or merged since {date}', { date: fmtDate(board.since) })]];
  const repo = $('#pull-repo', el); // only in a group
  const inputs = ['#pull-author', '#pull-reviewer', '#pull-stale'].map((id) => $(id, el));
  const draw = () => {
    const [author, reviewer, stale] = [inputs[0].value, inputs[1].value, inputs[2].checked];
    const cards = board.cards.filter((c) => (!repo?.value || c.repo === repo.value) && (!author || c.login === author) && (!reviewer || c.reviewers.some((r) => r.login === reviewer)) && (!stale || isStale(c, board.staleDays)));
    $('#pull-board', el).innerHTML = columns.map(([id, title, note]) => {
      const own = cards.filter((c) => c.column === id);
      return `<section class="column"><div class="card-head"><h3>${esc(title)}</h3><span class="muted small">${fmtNum(own.length)}</span>${note ? `<span class="muted small note">${esc(note)}</span>` : ''}</div>
        ${own.map((c) => pullCard(c, page, board.staleDays)).join('') || `<p class="empty">${esc(t('Nothing here'))}</p>`}</section>`;
    }).join('');
  };
  for (const input of $$('.toolbar select, .toolbar input', el)) input.addEventListener('change', draw);
  draw();
}
