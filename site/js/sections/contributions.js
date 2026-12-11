/**
 * @file Renderer of the "Contributions" section (data: scripts/analyzers/user/contributions.js).
 */

import { calendar } from '../core/charts.js';
import { card, kpis } from '../core/ui.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @returns {void}
 */
export function render(el, data) {
  const k = data.kinds;
  const note = data.source === 'graphql' ? 'last 12 months, public contributions' : 'last 90 days of public events (no token available)';
  el.innerHTML = `
    ${kpis([['Contributions', data.total], ['Longest streak', `${data.longestStreak} days`], ['Current streak', `${data.currentStreak} days`],
    ...(k ? [['Commits', k.commits], ['Pull requests', k.pullRequests], ['Issues', k.issues], ['Reviews', k.reviews]] : [])])}
    ${card('Contribution calendar', calendar(data.days), note)}`;
}
