/**
 * @file Renderer of the "Badges" section (data: scripts/analyzers/repo/badges.js): podium of the people with the most
 * badges, moments nobody can take away, and records that can still be taken (a click turns the card: the ranking is on its back).
 */

import { fmtDate } from '../core/dates.js';
import { foldRest } from '../core/fold.js';
import { $, $$, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { avatar, card, nameOf, person, pill } from '../core/ui.js';
import { FIXED, UNITS } from './awards-catalog.js';
import { FAMILIES, LIVE } from './awards-live.js';

const CROWN = `<svg class="crown" viewBox="0 0 64 46" aria-hidden="true"><path d="M6 16 L19 28 L32 8 L45 28 L58 16 L53 38 H11 Z"/><rect x="10" y="35" width="44" height="8" rx="2"/>
  <circle cx="6" cy="14" r="4"/><circle cx="32" cy="6" r="4.5"/><circle cx="58" cy="14" r="4"/></svg>`;

/**
 * How many badges of each kind.
 * @param {{live: number, fixed: number}} row - Row of the tally.
 * @returns {string} Plain text.
 */
const split = (row) => `${t('{n} records', { n: fmtNum(row.live) })} · ${t('{n} moments', { n: fmtNum(row.fixed) })}`;

/**
 * The three people with the most badges on a podium, the others as cards.
 * @param {object[]} tally - Rows, most badges first.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function podium(tally, page) {
  const metals = [3, 2, 1]; // gold, silver, bronze: the metals of the achievements
  const spot = (r, i) => `<div class="spot spot-${i + 1} metal-${metals[i]}">${CROWN}<span class="spot-face">${avatar(r.login, page.people)}</span><b><bdi>${esc(nameOf(r.login, page.people))}</bdi></b>
    <strong>${fmtNum(r.live + r.fixed)}</strong><span class="muted small">${esc(split(r))}</span><div class="step">${i + 1}</div></div>`;
  const others = (rows) => `<div class="tallies">${rows.map((r) => `<div class="tally">${person(r.login, page.people)}<strong>${fmtNum(r.live + r.fixed)}</strong><span class="muted small">${esc(split(r))}</span></div>`).join('')}</div>`;
  return `<div class="podium">${tally.slice(0, 3).map(spot).join('')}</div>${tally.length > 3 ? foldRest(tally.slice(3), others) : ''}`;
}

/**
 * Card of a record: its holders, and its ranking on the back, which is inert until the card is turned.
 * @param {object} badge - Live badge.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function record({ id, ranking }, page) {
  const [icon, name, rule, unit] = LIVE[id];
  const holders = ranking.filter(([, v]) => v === ranking[0][1]);
  const who = ([login, , , partner]) => [login, partner].filter(Boolean).map((l) => person(l, page.people)).join(' ');
  const say = ([, v, shown]) => UNITS[unit](shown ?? v);
  const rows = ranking.map((r) => `<li>${who(r)}<span class="muted small">${esc(say(r))}</span></li>`).join('');
  const title = `<h3>${esc(t(name))}</h3>`;
  return `<article class="flip"><button type="button" aria-pressed="false" aria-label="${esc(`${t(name)}: ${t('Ranking')}`)}"></button><div class="flip-inner"><div class="card badge"><span class="badge-icon" aria-hidden="true">${icon}</span><div>${title}<p class="muted small">${esc(t(rule))}</p>
    ${holders.slice(0, 3).map(who).join('')}${holders.length > 3 ? pill(`+${holders.length - 3}`) : ''}${pill(say(ranking[0]), 'info')}${holders.length > 1 ? pill(t('tie'), 'warn') : ''}</div></div>
    <div class="card flip-back" inert><header><span aria-hidden="true">${icon}</span>${title}</header><ol>${rows}</ol></div></div></article>`;
}

/**
 * Shows one side of a card.
 * @param {HTMLElement} flip - The card.
 * @param {boolean} turned - Whether its back is shown.
 * @returns {void}
 */
function turn(flip, turned) {
  flip.classList.toggle('turned', turned);
  $('button', flip).setAttribute('aria-pressed', String(turned));
  const [front, back] = $('.flip-inner', flip).children;
  front.inert = turned;
  back.inert = !turned;
}

/**
 * Card of a moment.
 * @param {object} badge - Fixed badge.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function moment({ id, n, login, t: time }, page) {
  const [icon, name, rule] = FIXED[id];
  const params = { n: fmtNum(n) };
  return `<article class="card badge"><span class="badge-icon" aria-hidden="true">${icon}</span><div><h3>${esc(t(name, params))}</h3><p class="muted small">${esc(t(rule, params))}</p>${person(login, page.people)}${pill(fmtDate(time), 'info')}</div></article>`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  if (!data.tally.length) {
    el.innerHTML = card(t('Badges'), `<p class="empty">${esc(t('Nothing yet.'))}</p>`);
    return;
  }
  const part = (title, note, items, body) => (items.length ? `<div class="part"><h2>${esc(title)}</h2><span class="muted small">${esc(note)}</span></div>${body}` : '');
  const grid = (items, draw) => `<div class="badges">${items.map((b) => draw(b, page)).join('')}</div>`;
  const known = data.live.filter((b) => LIVE[b.id]);
  const families = FAMILIES.map(([name, records]) => ({ name, items: Object.keys(records).map((id) => known.find((b) => b.id === id)).filter(Boolean) })).filter((f) => f.items.length)
    .map((f) => `<h3 class="family">${esc(t(f.name))} <span class="muted small">${fmtNum(f.items.length)}</span></h3>${grid(f.items, record)}`).join('');
  el.innerHTML = `${card(t('Badges per person'), podium(data.tally, page), count(data.live.length + data.fixed.length, 'badge'))}
    ${part(t('Moments'), t('nobody can take them away'), data.fixed, grid(data.fixed, moment))}
    ${part(t('Records'), t('anybody can still take them: click on one to see the ranking'), known, families)}`;
  for (const flip of $$('.flip', el)) flip.addEventListener('click', () => turn(flip, !flip.classList.contains('turned')));
}
