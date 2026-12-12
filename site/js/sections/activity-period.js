/**
 * @file Top of the "Activity" section: one week (or month) at a time, with arrows to go back, its numbers, who did
 * what, and a button copying it in Markdown (activity-markdown.js).
 */

import { fmtSpan, thisPeriod } from '../core/dates.js';
import { $, ago, baseName, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { itemLink } from '../core/links.js';
import { barList, card, kpis, nameOf, person, repoTag } from '../core/ui.js';
import { activityMarkdown } from './activity-markdown.js';

/** Period shown per section, kept when the page is drawn again (theme, language). */
const shown = new WeakMap();

/**
 * List of pull requests or issues of the period.
 * @param {string[]} items - HTML of each line.
 * @param {number} total - How many there were: the oldest periods only know their number.
 * @param {string} empty - Text when there were none.
 * @returns {string} HTML.
 */
const list = (items, total, empty) => `<ul class="list scroll">${items.map((i) => `<li>${i}</li>`).join('') || `<li class="empty">${esc(total ? t('Too old to be listed one by one.') : empty)}</li>`}</ul>`;

/**
 * Cards of a period.
 * @param {object} p - Entry of data.periods.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function periodCards(p, data, page) {
  const merged = p.merged.map((x) => `${itemLink(page, x)}${repoTag(x.repo)}${person(x.login, page.people)}<span class="muted small">${esc(ago(x.merged))}</span>`);
  const solved = p.solved.map((x) => `${itemLink(page, x)}${repoTag(x.repo)}${x.people.map((login) => person(login, page.people)).join('')}`);
  const bars = (rows, name) => barList(rows.map(([key, n]) => ({ name: name(key), value: n, text: count(n, 'commit') })));
  return `
    ${kpis([[t('Commits'), p.commits], [t('Lines changed'), p.add + p.del, `\u200E+${fmtNum(p.add)} −${fmtNum(p.del)}`], [t('PRs merged'), p.prsMerged], [t('PRs opened'), p.prsOpened],
    [t('Issues closed'), p.issuesSolved, t('{n} opened', { n: fmtNum(p.issuesOpened) })], ...(data.hasScreens ? [[t('New screens'), p.screens.length]] : [])])}
    <div class="grid2">
      ${card(t('Who worked'), bars(p.people, (login) => nameOf(login, page.people)))}
      ${p.repos.length ? card(t('Where'), bars(p.repos, baseName), t('by repository')) : ''}
      ${card(t('Pull requests merged'), list(merged, p.prsMerged, t('No pull request merged.')), fmtNum(p.prsMerged))}
      ${card(t('Issues closed'), list(solved, p.issuesSolved, t('No issue closed.')), fmtNum(p.issuesSolved))}
      ${p.screens.length ? card(t('New screens'), `<div class="chips">${p.screens.map((s) => `<span class="pill info"><bdi>${esc(s.key)}</bdi></span>`).join('')}</div>`, fmtNum(p.screens.length)) : ''}
    </div>`;
}

/**
 * Draws the navigation and the period, and wires its buttons.
 * @param {HTMLElement} el - Element to fill.
 * @param {object} data - Section data.
 * @param {object} page - Page context (people, target, title).
 * @returns {void}
 */
export function renderPeriods(el, data, page) {
  const last = data.periods.length - 1;
  const index = shown.get(data) ?? last;
  const p = data.periods[index];
  if (!p) return;
  el.innerHTML = `<div class="period-nav">
      <div class="tabs small"><button type="button" data-go="-1" title="${esc(t('Earlier'))}" aria-label="${esc(t('Earlier'))}"${index ? '' : ' disabled'}><span class="arrow">←</span></button>
        <button type="button" data-go="1" title="${esc(t('Later'))}" aria-label="${esc(t('Later'))}"${index < last ? '' : ' disabled'}><span class="arrow">→</span></button></div>
      <h2>${esc(fmtSpan(p))}${index === last ? ` <span class="muted">(${esc(t('current'))})</span>` : ''}</h2>
      ${index < last ? `<button type="button" class="btn" data-go="${last - index}">${esc(thisPeriod('Back to'))}</button>` : ''}
      <button type="button" class="btn end" id="copy-md">${esc(t('Copy as Markdown'))}</button></div>
    ${periodCards(p, data, page)}`;
  for (const button of el.querySelectorAll('[data-go]')) {
    button.addEventListener('click', () => {
      shown.set(data, index + Number(button.dataset.go));
      renderPeriods(el, data, page);
      (el.querySelector(`[data-go="${button.dataset.go}"]:not(:disabled)`) || $('[data-go]:not(:disabled)', el))?.focus(); // the arrows stay usable from the keyboard
    });
  }
  $('#copy-md', el).addEventListener('click', async ({ currentTarget: button }) => {
    const text = activityMarkdown(p, { title: page.title, url: location.href, page, hasScreens: data.hasScreens });
    button.textContent = await navigator.clipboard.writeText(text).then(() => t('Copied ✓'), () => t('The browser refused the copy'));
    setTimeout(() => { button.textContent = t('Copy as Markdown'); }, 2500);
  });
}
