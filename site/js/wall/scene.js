/**
 * @file Frame shared by the scenes of the second screen.
 */

import { esc } from '../core/format.js';

/**
 * Frame of a scene.
 * @param {string} title - Title (plain text).
 * @param {string} body - Body (HTML).
 * @returns {string} HTML.
 */
export const scene = (title, body) => `<h2>${esc(title)}</h2>${body}`;

/**
 * Scene with nothing to do: an icon and a sentence.
 * @param {string} title - Title (plain text).
 * @param {string} icon - Emoji.
 * @param {string} text - Sentence (plain text).
 * @returns {string} HTML.
 */
export const restScene = (title, icon, text) => scene(title, `<div class="wall-empty"><span class="wall-icon">${icon}</span><p>${esc(text)}</p></div>`);
