/**
 * @file Renderer of the "Profile" section (data: scripts/analyzers/user/profile.js): a banner with who the account is, in
 * the colors of its picture, its big numbers and one bar per day of work. Numbers and days come from the sections shown on
 * the same page (`page.together`): the contributions of the year, and the work in the repositories.
 */

import { fmtDate } from '../core/dates.js';
import { skyline } from '../core/figures.js';
import { $, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { tintFrom } from '../core/tint.js';
import { link } from '../core/ui.js';
import { figures, isWholeYear, workFigures } from './profile-figures.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context (`together`: data of the sections of the page, by id).
 * @returns {void}
 */
export function render(el, data, page) {
  const { totals } = data;
  const { work, contributions } = page.together || {};
  const blog = data.blog ? link(/^https?:/.test(data.blog) ? data.blog : `https://${data.blog}`, data.blog) : '';
  const facts = [link(data.url, `@${data.login}`), data.company && esc(data.company), data.location && esc(data.location), blog, esc(t('on GitHub since {date}', { date: fmtDate(data.created) }))].filter(Boolean);
  const social = [[t('Followers'), data.followers], [t('Following'), data.following], [t('Public repositories'), data.publicRepos], [t('Stars received'), totals.stars], [t('Forks received'), totals.forks]];
  const [days, say] = work?.days.length && !isWholeYear(contributions) ? [work.days, (n) => count(n, 'commit')] : [contributions?.days || [], (n) => count(n, 'contribution')];
  const bars = skyline(days, say);
  el.innerHTML = `<div class="hero">
    <div class="hero-head"><span class="hero-pic"><img src="${esc(data.avatar)}" alt=""></span>
      <div class="hero-id"><h2><bdi>${esc(data.name)}</bdi></h2><p class="hero-facts">${facts.map((f) => `<span>${f}</span>`).join('')}</p>${data.bio ? `<p class="hero-bio" dir="auto">${esc(data.bio)}</p>` : ''}</div></div>
    ${work ? workFigures(work, contributions) : figures(social)}
    ${bars ? `${bars}<p class="muted small">${esc(t('One bar per day, until today'))}</p>` : ''}
  </div>
  ${work ? `<ul class="social">${social.map(([name, n]) => `<li><b>${fmtNum(n)}</b> ${esc(name)}</li>`).join('')}</ul>` : ''}`;
  tintFrom($('.hero', el), data.avatar);
}
