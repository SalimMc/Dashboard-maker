/**
 * @file Renderer of the "Profile" section (data: scripts/analyzers/user/profile.js).
 */

import { fmtDate } from '../core/dates.js';
import { esc } from '../core/format.js';
import { card, kpis, link } from '../core/ui.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @returns {void}
 */
export function render(el, data) {
  const t = data.totals;
  const blog = data.blog ? link(/^https?:/.test(data.blog) ? data.blog : `https://${data.blog}`, data.blog) : '';
  const facts = [data.company && esc(data.company), data.location && esc(data.location), blog, `on GitHub since ${fmtDate(data.created)}`].filter(Boolean).join(' · ');
  el.innerHTML = `
    ${card(data.type === 'Organization' ? 'Organization' : 'Profile', `<div class="profile-head"><img class="avatar lg" src="${esc(data.avatar)}" alt="">
      <div><h2>${esc(data.name)}</h2><p class="muted">${link(data.url, `@${data.login}`)}</p>${data.bio ? `<p>${esc(data.bio)}</p>` : ''}<p class="muted small">${facts}</p></div></div>`)}
    ${kpis([['Followers', data.followers], ['Following', data.following], ['Public repositories', data.publicRepos], ['Stars earned', t.stars], ['Forks of their work', t.forks],
    ['Own / forked repos', `${t.sources} / ${t.forked}`]])}`;
}
