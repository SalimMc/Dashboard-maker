/**
 * @file Project type detection.
 *
 * Input: every path of the repository plus the content of a few manifest files (see manifestPaths()).
 * Output: the most likely project type, a confidence level, the reasons, the frameworks, the traits and the
 * main languages. Detection is a weighted vote: each rule that matches adds its weight to one type, and the
 * highest total wins (ties go to the type listed first in project-types.js).
 *
 * The same function runs in the setup page (files read through the GitHub API) and in the build
 * (files read from the clone), so both always agree. Standard JavaScript only.
 */

import { PROJECT_TYPES, projectType } from './project-types.js';
import { findFrameworks, MANIFEST_PATTERNS } from './frameworks.js';
import { isIgnoredPath, languagesByFiles } from './languages.js';
import { detectTraits } from './traits.js';

const { JVM, PY, PKG, CARGO } = MANIFEST_PATTERNS;

/** Framework kinds that make a project an application rather than a package or tool. */
const APP_KINDS = ['frontend', 'fullstack', 'backend', 'game', 'mobile', 'data'];

/**
 * Whether the project is a package without any application framework (so a package rule may apply).
 * @param {object} p - Probe.
 * @returns {boolean} True when no application framework was found.
 */
const plainPackage = (p) => !APP_KINDS.some((kind) => p.kind(kind));

/**
 * Scoring rules. `test` receives the probe; a matching rule adds `weight` to `type` and records `reason`.
 * @type {{type: string, weight: number, reason: string, test: (probe: object) => boolean}[]}
 */
export const RULES = [
  { type: 'android', weight: 6, reason: 'Gradle applies the Android plugin', test: (p) => p.dep(JVM, /com\.android\.(application|library)|android\.application|android\.library/) },
  { type: 'android', weight: 4, reason: 'AndroidManifest.xml found', test: (p) => p.has(/(^|\/)AndroidManifest\.xml$/) },
  { type: 'android', weight: 3, reason: 'Flutter app', test: (p) => p.framework('Flutter') },
  { type: 'ios', weight: 6, reason: 'Xcode project found', test: (p) => p.has(/\.(xcodeproj|xcworkspace)\//) },
  { type: 'ios', weight: 3, reason: 'Swift package', test: (p) => p.has(/(^|\/)Package\.swift$/) },
  { type: 'ios', weight: 2, reason: 'Swift sources', test: (p) => p.count(/\.swift$/) >= 3 },
  { type: 'game', weight: 8, reason: 'Unity project', test: (p) => p.has(/(^|\/)ProjectSettings\/ProjectVersion\.txt$/) },
  { type: 'game', weight: 8, reason: 'Godot project', test: (p) => p.has(/(^|\/)project\.godot$/) },
  { type: 'game', weight: 8, reason: 'Unreal project', test: (p) => p.has(/\.uproject$/) },
  { type: 'game', weight: 6, reason: 'game library', test: (p) => p.kind('game') },
  { type: 'game', weight: 2, reason: 'scene files', test: (p) => p.has(/\.(unity|tscn|umap)$/) },
  { type: 'web-fullstack', weight: 7, reason: 'full-stack web framework', test: (p) => p.kind('fullstack') },
  { type: 'web-frontend', weight: 5, reason: 'front-end framework', test: (p) => p.kind('frontend') },
  { type: 'web-frontend', weight: 2, reason: 'HTML and CSS files', test: (p) => p.has(/\.html?$/) && p.has(/\.(css|scss|sass|less)$/) },
  { type: 'web-backend', weight: 5, reason: 'server framework', test: (p) => p.kind('backend') },
  { type: 'web-backend', weight: 3, reason: 'Django manage.py', test: (p) => p.has(/(^|\/)manage\.py$/) },
  { type: 'data-science', weight: 3, reason: 'Jupyter notebooks', test: (p) => p.has(/\.ipynb$/) },
  { type: 'data-science', weight: 3, reason: 'five notebooks or more', test: (p) => p.count(/\.ipynb$/) >= 5 },
  { type: 'data-science', weight: 3, reason: 'data / machine learning libraries', test: (p) => p.kind('data') },
  { type: 'library', weight: 3, reason: 'package with a command-line entry point', test: (p) => plainPackage(p) && (p.dep(PY, /\[project\.scripts\]|console_scripts/) || p.dep(PKG, /"bin"\s*:/) || p.dep(CARGO, /\[\[bin\]\]/)) },
  { type: 'library', weight: 2, reason: 'publishable package manifest', test: (p) => plainPackage(p) && (p.dep(PY, /^\[project\]|setup\(/m) || p.dep(CARGO, /^\[package\]/m) || p.has(/\.gemspec$/)) },
  { type: 'library', weight: 1, reason: 'no specific framework found', test: () => true },
];

/**
 * Builds the probe: small query helpers over the paths, manifests and frameworks, used by rules and traits.
 * @param {string[]} paths - Project paths (ignored folders already removed).
 * @param {Record<string, string>} manifests - Manifest path -> content.
 * @param {{name: string, kind: string}[]} frameworks - Frameworks found in the manifests.
 * @returns {object} The probe: has(re), count(re), dep(fileRe, contentRe), framework(name), kind(kind).
 */
export function makeProbe(paths, manifests, frameworks) {
  const entries = Object.entries(manifests);
  return {
    has: (re) => paths.some((p) => re.test(p)),
    count: (re) => paths.reduce((n, p) => n + (re.test(p) ? 1 : 0), 0),
    dep: (fileRe, contentRe) => entries.some(([p, text]) => fileRe.test(p) && contentRe.test(text)),
    framework: (name) => frameworks.some((f) => f.name === name),
    kind: (kind) => frameworks.some((f) => f.kind === kind),
  };
}

/**
 * Adds the scores of all matching rules, then merges "front end + back end" into "full stack".
 * @param {object} probe - Probe from makeProbe().
 * @returns {{scores: Record<string, number>, reasons: Record<string, string[]>}} Score and reasons per type.
 */
export function scoreTypes(probe) {
  const scores = Object.fromEntries(PROJECT_TYPES.map((t) => [t.id, 0]));
  const reasons = Object.fromEntries(PROJECT_TYPES.map((t) => [t.id, []]));
  for (const rule of RULES) {
    if (!rule.test(probe)) continue;
    scores[rule.type] += rule.weight;
    reasons[rule.type].push(rule.reason);
  }
  const front = scores['web-frontend'];
  const back = scores['web-backend'];
  if (front >= 5 && back >= 5 && Math.min(front, back) + 2 > scores['web-fullstack']) {
    scores['web-fullstack'] = Math.min(front, back) + 2;
    reasons['web-fullstack'].push('both a front-end and a server framework');
  }
  return { scores, reasons };
}

/**
 * Detects the type, frameworks, traits and languages of a project.
 * @param {{paths: string[], manifests?: Record<string, string>}} input - Repository paths and manifest contents.
 * @returns {{type: string, label: string, confidence: 'high'|'medium'|'low', reasons: string[],
 *   scores: Record<string, number>, frameworks: string[], traits: import('./traits.js').Traits,
 *   languages: {language: string, files: number}[]}} The detection result, ready to be stored in data.json.
 */
export function detectProject({ paths, manifests = {} }) {
  const own = paths.filter((p) => !isIgnoredPath(p));
  const frameworks = findFrameworks(manifests);
  const probe = makeProbe(own, manifests, frameworks);
  const { scores, reasons } = scoreTypes(probe);
  const best = PROJECT_TYPES.reduce((a, b) => (scores[b.id] > scores[a.id] ? b : a));
  const score = scores[best.id];
  return {
    type: best.id,
    label: projectType(best.id).label,
    confidence: score >= 6 ? 'high' : score >= 3 ? 'medium' : 'low',
    reasons: reasons[best.id],
    scores,
    frameworks: frameworks.map((f) => f.name),
    traits: detectTraits(probe, own),
    languages: languagesByFiles(own),
  };
}
