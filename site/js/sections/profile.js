/**
 * @file Renderer of the "Profile" section (data: scripts/analyzers/user/profile.js).
 */

import { fmtDate } from '../core/dates.js';
import { esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { card, kpis, link } from '../core/ui.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @returns {void}
 */
export function render(el, data) {
  const { totals } = data;
  const blog = data.blog ? link(/^https?:/.test(data.blog) ? data.blog : `https://${data.blog}`, data.blog) : '';
  const facts = [data.company && esc(data.company), data.location && esc(data.location), blog, esc(t('on GitHub since {date}', { date: fmtDate(data.created) }))].filter(Boolean).join(' · ');
  el.innerHTML = `
    ${card(data.type === 'Organization' ? t('Organization') : t('Profile'), `<div class="profile-head"><img class="avatar lg" src="${esc(data.avatar)}" alt="">
      <div><h2>${esc(data.name)}</h2><p class="muted">${link(data.url, `@${data.login}`)}</p>${data.bio ? `<p dir="auto">${esc(data.bio)}</p>` : ''}<p class="muted small">${facts}</p></div></div>`)}
    ${kpis([[t('Followers'), data.followers], [t('Following'), data.following], [t('Public repositories'), data.publicRepos], [t('Stars received'), totals.stars], [t('Forks received'), totals.forks],
    [t('Own / forked repositories'), `${totals.sources} / ${totals.forked}`]])}`;
}
