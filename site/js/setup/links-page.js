/**
 * @file First page of the setup: one field per GitHub link. Pure functions: HTML and checks of the links;
 * js/setup/main.js wires the events.
 */

import { esc } from '../core/format.js';
import { later, t } from '../core/i18n.js';
import { parseTarget } from '../shared/targets.js';

/** Text shown next to a link, per kind of target. */
const KINDS = { repo: later('Repository'), user: later('Profile or organization') };

/**
 * Splits pasted text into links, so that several links pasted at once get one field each.
 * @param {string} text - Pasted or typed text.
 * @returns {string[]} Links.
 */
export const splitLinks = (text) => String(text ?? '').split(/[\s,]+/).filter(Boolean);

/**
 * Explains why the links cannot make one dashboard: it follows repositories, or one profile or organization.
 * @param {string[]} links - Links, empty fields left out.
 * @param {number} max - Most repositories.
 * @returns {string} Message, empty when the links are fine.
 */
export function linksProblem(links, max) {
  if (!links.length) return t('Paste at least one GitHub link.');
  const targets = links.map(parseTarget);
  const unknown = links.filter((_, i) => !targets[i]);
  if (unknown.length) return t('Not a GitHub repository, profile or organization: {links}', { links: unknown.join(', ') });
  const accounts = [...new Set(targets.filter((x) => x.kind === 'user').map((x) => x.login))];
  if (accounts.length && links.length > 1) {
    const names = accounts.join(` ${t('and')} `);
    return accounts.length === links.length
      ? t('{names} can’t share a dashboard: it follows one profile or one organization. Keep one of them, or paste repository links instead.', { names })
      : t('{names} can’t be combined with repositories. Keep only repository links, or only that profile or organization.', { names });
  }
  if (links.length > max) return t('Up to {max} repositories fit here. Remove {extra}, or follow a whole organization with its link.', { max, extra: links.length - max });
  return '';
}

/**
 * One link field.
 * @param {string} link - Value.
 * @param {number} i - Position.
 * @param {{several: boolean, checked: boolean}} options - Whether it can be removed, and whether to show its kind.
 * @returns {string} HTML.
 */
function linkField(link, i, { several, checked }) {
  const kind = checked && link.trim() ? parseTarget(link)?.kind : null;
  const bad = checked && link.trim() && kind !== 'repo';
  return `<div class="link-row${bad ? ' bad' : ''}"><div class="link-field">
    <input type="text" name="link" value="${esc(link)}" placeholder="https://github.com/…" dir="ltr" aria-label="${esc(t('GitHub link {n}', { n: i + 1 }))}" autocomplete="off" spellcheck="false">
    ${checked && link.trim() ? `<span class="pill">${esc(kind ? t(KINDS[kind]) : t('Unknown'))}</span>` : ''}</div>
    ${several ? `<button class="icon-btn remove" type="button" data-remove="${i}" aria-label="${esc(t('Remove link {n}', { n: i + 1 }))}" title="${esc(t('Remove'))}"><span>✕</span></button>` : ''}</div>`;
}

/**
 * The page.
 * @param {string[]} links - One value per field (at least one).
 * @param {{max: number, problem?: string}} options - Most fields, and why the links were refused.
 * @returns {string} HTML.
 */
export function linksPage(links, { max, problem = '' }) {
  const options = { several: links.length > 1, checked: Boolean(problem) };
  return `<form class="links-page" id="linksForm"><div><h2>${esc(t('What should the dashboard follow?'))}</h2>
    <p class="muted">${esc(t('One organization, one profile, or up to {max} public repositories.', { max }))}</p></div>
    <div class="link-rows">${links.map((l, i) => linkField(l, i, options)).join('')}
      ${links.length < max ? `<button class="add-link" type="button" id="addLink">+ ${esc(t('Add another repository'))}</button>` : ''}</div>
    <div class="alert" id="problem" role="alert"${problem ? '' : ' hidden'}>${esc(problem)}</div>
    <div><button class="btn primary big" type="submit">${esc(t('Analyze'))}</button></div></form>`;
}
