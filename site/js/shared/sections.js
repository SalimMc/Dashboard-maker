/**
 * @file Catalog of the dashboard sections.
 *
 * A section is one tab of the dashboard. Each one has an analyzer on the build side
 * (scripts/analyzers/<target>/<id>.js) and a renderer on the site side (site/js/sections/<id>.js),
 * both found by the section id. `recommended` decides whether the setup page ticks it by default:
 * generic sections always, project-specific ones only when the detection says they will have content.
 * Shared between the browser and Node: standard JavaScript only.
 */

/**
 * @typedef {object} SectionInfo
 * @property {string} id - Stable identifier, written in dashboard.config.json.
 * @property {'repo'|'user'|'any'} target - Kind of target the section works on ('any': both).
 * @property {string} title - Tab title.
 * @property {string} description - What the section shows, for the setup page.
 * @property {(detection: object) => boolean} recommended - Whether to tick it by default for this detection.
 */

const always = () => true;
/** Routes need a server, or a front-end framework with file-based routing: plain HTML sites have none. */
const hasRoutes = (d) => ['web-fullstack', 'web-backend'].includes(d.type) || (d.type === 'web-frontend' && d.frameworks?.length > 0);

/** @type {SectionInfo[]} In display order. */
export const SECTIONS = [
  { id: 'overview', target: 'repo', title: 'Overview', description: 'Repository facts, totals, languages and the detected project type.', recommended: always },
  { id: 'contributors', target: 'repo', title: 'Contributors', description: 'Commits, lines, pull requests and issues per person, and who is active each week.', recommended: always },
  { id: 'activity', target: 'repo', title: 'Activity', description: 'Commits and lines per week, when the team commits (weekday × hour) and the latest commits.', recommended: always },
  { id: 'pull-requests', target: 'repo', title: 'Pull requests', description: 'Open pull requests, merges per week and time to merge.', recommended: always },
  { id: 'issues', target: 'repo', title: 'Issues', description: 'Open issues, issues opened and closed per week, labels and time to close.', recommended: always },
  { id: 'code', target: 'repo', title: 'Code', description: 'Lines per language and folder, biggest files and hotspots (files changed often and recently).', recommended: always },
  { id: 'screens', target: 'repo', title: 'Screens', description: 'UI screens paired with their ViewModels (Android, iOS, Flutter, MVVM projects).', recommended: (d) => ['android', 'ios'].includes(d.type) || d.traits.mvvm },
  { id: 'routes', target: 'repo', title: 'Routes & API', description: 'Pages of the site and API endpoints, from file-based routing and route declarations.', recommended: hasRoutes },
  { id: 'data-model', target: 'repo', title: 'Data model', description: 'Database tables, models, collections and migrations.', recommended: (d) => d.traits.database.length > 0 },
  { id: 'game', target: 'repo', title: 'Game content', description: 'Engine, scenes, scripts and assets (images, sounds, models…).', recommended: (d) => d.type === 'game' },
  { id: 'notebooks', target: 'repo', title: 'Notebooks', description: 'Jupyter notebooks with their cells, and the data files of the repository.', recommended: (d) => d.type === 'data-science' || d.traits.notebooks > 0 },
  { id: 'profile', target: 'user', title: 'Profile', description: 'Who the person or organization is, followers and totals.', recommended: always },
  { id: 'repositories', target: 'user', title: 'Repositories', description: 'Most starred and most recently pushed repositories.', recommended: always },
  { id: 'languages', target: 'user', title: 'Languages', description: 'Languages used across the repositories.', recommended: always },
  { id: 'contributions', target: 'user', title: 'Contributions', description: 'Contribution calendar of the last year and totals per kind.', recommended: always },
  { id: 'trends', target: 'any', title: 'Trends', description: 'How stars, open issues, code size, contributors (or followers) evolve, rebuilt from history and saved at every build.', recommended: always },
];

/** Every section id, for validation. */
export const SECTION_IDS = SECTIONS.map((s) => s.id);

/**
 * Looks a section up by id.
 * @param {string} id - Section identifier.
 * @returns {SectionInfo | undefined} The section, or undefined when unknown.
 */
export function sectionInfo(id) {
  return SECTIONS.find((s) => s.id === id);
}

/**
 * Whether a section can be used for a kind of target.
 * @param {SectionInfo} info - Section.
 * @param {'repo'|'user'} kind - Target kind.
 * @returns {boolean} True when the section is for that kind, or for both.
 */
export function fitsTarget(info, kind) {
  return info.target === kind || info.target === 'any';
}

/**
 * Sections available for a target kind, each flagged as recommended or not for a detection.
 * @param {'repo'|'user'} kind - Target kind.
 * @param {object | null} detection - Result of detectProject(), or null for user targets.
 * @returns {(SectionInfo & {isRecommended: boolean})[]} Sections in display order.
 */
export function sectionsFor(kind, detection) {
  return SECTIONS.filter((s) => fitsTarget(s, kind))
    .map((s) => ({ ...s, isRecommended: kind === 'user' || !detection ? true : s.recommended(detection) }));
}

/**
 * Ids of the sections to show when the config does not list them.
 * @param {'repo'|'user'} kind - Target kind.
 * @param {object | null} detection - Result of detectProject(), or null for user targets.
 * @returns {string[]} Recommended section ids, in display order.
 */
export function defaultSections(kind, detection) {
  return sectionsFor(kind, detection).filter((s) => s.isRecommended).map((s) => s.id);
}
