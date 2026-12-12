/**
 * @file The current config when reconfiguring: which of its choices still apply to what is being configured,
 * and the text that refills step 1. Pure functions; js/setup/main.js uses them.
 */

import { targetUrl } from '../shared/targets.js';

/**
 * Case-insensitive equality of GitHub names.
 * @param {string} a - Name.
 * @param {string} b - Name.
 * @returns {boolean} True when they name the same account or repository.
 */
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

/**
 * The current config when it is about the same target, so that its choices are shown again. A group of listed
 * repositories matches any other list, so repositories can be added or removed while keeping the choices.
 * @param {object | null} saved - Normalized current config (data.json `config`), or null.
 * @param {object} target - Target being configured.
 * @returns {object | null} `saved`, or null to start from the recommendations.
 */
export function savedFor(saved, target) {
  const s = saved?.target;
  if (!s || s.kind !== target.kind) return null;
  if (target.kind === 'repo') return same(s.repo, target.repo) ? saved : null;
  if (target.kind === 'user') return same(s.login, target.login) ? saved : null;
  return Boolean(s.org) === Boolean(target.org) && (!s.org || same(s.org, target.org)) ? saved : null;
}

/**
 * Text to prefill step 1 with when reconfiguring.
 * @param {object | undefined} target - Target of the current config.
 * @returns {string} Links separated by spaces.
 */
export const prefillOf = (target) => (!target ? '' : target.repos ? target.repos.map((r) => `https://github.com/${r}`).join(' ') : targetUrl(target));
