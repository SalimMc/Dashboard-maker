/**
 * @file Catalog of the project types the engine recognizes.
 *
 * The type decides which project-specific sections are recommended (see sections.js) and is shown on the
 * dashboard. Detection rules live in detect.js; this file only describes the types.
 * Shared between the browser and Node: standard JavaScript only.
 */

/**
 * @typedef {object} ProjectType
 * @property {string} id - Stable identifier written in dashboard.config.json.
 * @property {string} label - Human name shown in the setup page and on the dashboard.
 * @property {string} description - One sentence explaining what falls in this type.
 */

/** @type {ProjectType[]} Every known type, most specific first; "library" is the fallback. */
export const PROJECT_TYPES = [
  { id: 'android', label: 'Android app', description: 'Kotlin or Java app built with Gradle and the Android plugin.' },
  { id: 'ios', label: 'iOS / macOS app', description: 'Swift or Objective-C app with an Xcode project or a Swift package.' },
  { id: 'web-fullstack', label: 'Full-stack web app', description: 'Web app with both pages and a server (Next.js, Nuxt, SvelteKit, or a front end plus an API).' },
  { id: 'web-frontend', label: 'Web front end', description: 'Browser app or website (React, Vue, Svelte, Angular, plain HTML…).' },
  { id: 'web-backend', label: 'Web back end / API', description: 'Server or API (Express, Django, Flask, FastAPI, Spring, Rails, Laravel…).' },
  { id: 'game', label: 'Game', description: 'Game made with an engine (Unity, Godot, Unreal) or a game library (libGDX, Pygame, Phaser…).' },
  { id: 'data-science', label: 'Data science / notebooks', description: 'Jupyter notebooks, data analysis or machine learning code.' },
  { id: 'library', label: 'Library / CLI / other', description: 'Anything else: a library, a command-line tool, scripts, coursework…' },
];

/** Identifiers of every known type, for validation. */
export const PROJECT_TYPE_IDS = PROJECT_TYPES.map((t) => t.id);

/**
 * Looks a type up by id.
 * @param {string} id - A type identifier.
 * @returns {ProjectType} The matching type, or the "library" fallback for unknown ids.
 */
export function projectType(id) {
  return PROJECT_TYPES.find((t) => t.id === id) || PROJECT_TYPES[PROJECT_TYPES.length - 1];
}
