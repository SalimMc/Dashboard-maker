/**
 * @file Reads what the person chose in step 2 of the setup page. js/setup/main.js turns it into the config.
 * `state` is the page state documented there.
 */

import { $, $$ } from '../core/format.js';
import { repoSectionsFor } from '../shared/sections.js';
import { mergeRepoSections, savedFor } from './current.js';

/**
 * Reads the settings fields, to keep them when step 2 is drawn again.
 * @returns {{title: string, timezone: string, hideBots: boolean}} Current settings.
 */
export const readSettings = () => ({ title: $('#title').value, timezone: $('#timezone').value, hideBots: $('#hideBots')?.checked ?? true });

/**
 * The target written in the config: all the repositories of an account leave out the unticked ones, picked
 * repositories are the ticked ones.
 * @param {object} state - Page state.
 * @returns {object | null} Target, or null when no repository is ticked.
 */
export function chosenTarget(state) {
  const boxes = $$('input[name=member]');
  if (!boxes.length) return state.target;
  const ticked = boxes.filter((i) => i.checked).map((i) => i.value);
  if (!ticked.length) return null;
  if (state.scope === 'pick') return { kind: 'group', repos: ticked };
  const exclude = boxes.filter((i) => !i.checked).map((i) => i.value);
  return exclude.length ? { ...state.target, exclude } : state.target;
}

/**
 * Per-repository sections of a group (see mergeRepoSections()).
 * @param {object} state - Page state.
 * @param {object} target - Result of chosenTarget().
 * @returns {Record<string, string[]>} repoSections of the config.
 */
export function chosenRepoSections(state, target) {
  const shown = state.members.map((m) => ({
    repo: m.repo,
    picked: $$('input[name=repoSection]:checked').filter((i) => i.dataset.repo === m.repo).map((i) => i.value),
    recommended: repoSectionsFor(m.detection).filter((s) => s.isRecommended).map((s) => s.id),
  }));
  return mergeRepoSections(savedFor(state.saved, target)?.repoSections, shown, target);
}

/**
 * Enforces the most repositories that can be picked: once reached, the unticked ones are disabled.
 * @param {number} max - Limit.
 * @returns {void}
 */
export function limitPicks(max) {
  const boxes = $$('input[name=member]');
  const count = boxes.filter((i) => i.checked).length;
  for (const box of boxes) box.disabled = !box.checked && count >= max;
  $('#pickCount').textContent = `${count} of ${max}`;
}
