/**
 * @file Selectors that filter a list: by person, by repository.
 */

import { baseName, esc } from './format.js';
import { t } from './i18n.js';

/**
 * A filter.
 * @param {string} id - Id of the selector.
 * @param {string} all - Text of the first option, which filters nothing.
 * @param {[string, string][]} options - [value, text].
 * @param {string} [value] - Value chosen.
 * @returns {string} HTML.
 */
export const filterSelect = (id, all, options, value = '') => `<select id="${id}" aria-label="${esc(all)}"><option value="">${esc(all)}</option>${options
  .map(([key, text]) => `<option value="${esc(key)}"${key === value ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select>`;

/**
 * Filter by repository.
 * @param {string} id - Id of the selector.
 * @param {object} page - Page context (`repos`: those of the group).
 * @param {string} [value] - Repository chosen.
 * @returns {string} HTML; empty when there is nothing to choose.
 */
export const repoFilter = (id, page, value) => (page.repos?.length > 1 ? filterSelect(id, t('All repositories'), page.repos.map((r) => [r, baseName(r)]), value) : '');
