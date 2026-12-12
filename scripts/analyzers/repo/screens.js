/**
 * @file "Screens" section: UI screens and their ViewModels, for mobile and MVVM projects.
 *
 * A screen is a file named <Key><Suffix>.<ext> with a UI suffix (Screen, Fragment, Activity, Page,
 * ViewController, or View for Swift). A ViewModel is <Key>ViewModel.<ext>. Files sharing the same <Key>
 * form one unit: CreateTaskScreen.kt + CreateTaskViewModel.kt -> unit "CreateTask". Test files are skipped.
 * The feature of a unit is the folder after "ui/" (Android convention) or else the screen's parent folder.
 *
 * Output:
 *   { units: [{ key, feature, kind, screen: FileInfo | null, viewModel: FileInfo | null, tests: [path] }],
 *     counts: { units, paired, screenOnly, viewModelOnly }, features: [{ feature, units }] }
 *   FileInfo = { path, lines, creator, created, lastModified, commits }
 */

import { historyOf } from '../../lib/history.js';
import { isTestPath } from '../../../site/js/shared/languages.js';
import { countLines } from '../../lib/sources.js';

/** UI suffixes, longest first so that "ViewController" wins over "View". `ext` lists the allowed extensions. */
const UI_SUFFIXES = [
  { suffix: 'ViewController', ext: /\.(swift|m)$/ },
  { suffix: 'Screen', ext: /\.(kt|java|dart|swift|tsx|jsx|ts|js)$/ },
  { suffix: 'Fragment', ext: /\.(kt|java)$/ },
  { suffix: 'Activity', ext: /\.(kt|java)$/ },
  { suffix: 'Page', ext: /\.(dart|kt|swift)$/ },
  { suffix: 'View', ext: /\.swift$/ },
];
const VIEW_MODEL = /ViewModel\.(kt|java|swift|dart|ts|cs)$/;

/**
 * Classifies one path as a screen, a ViewModel or neither.
 * @param {string} path - Repository-relative path.
 * @returns {{key: string, role: 'screen'|'viewModel', kind: string} | null} The role, or null.
 */
export function classifyUiFile(path) {
  const file = path.slice(path.lastIndexOf('/') + 1);
  const base = file.slice(0, file.lastIndexOf('.'));
  if (VIEW_MODEL.test(file)) {
    const key = base.slice(0, -'ViewModel'.length);
    return key ? { key, role: 'viewModel', kind: 'ViewModel' } : null;
  }
  for (const { suffix, ext } of UI_SUFFIXES) {
    if (base.endsWith(suffix) && ext.test(file) && base.length > suffix.length) {
      return { key: base.slice(0, -suffix.length), role: 'screen', kind: suffix };
    }
  }
  return null;
}

/**
 * Feature (group) of a UI file: the folder after "ui/" when there is one, else the parent folder.
 * @param {string} path - Repository-relative path.
 * @returns {string} The feature name, "(root)" for files at the root.
 */
export function featureOf(path) {
  const parts = path.split('/');
  const ui = parts.lastIndexOf('ui');
  if (ui >= 0 && ui < parts.length - 2) return parts[ui + 1];
  return parts.length > 1 ? parts[parts.length - 2] : '(root)';
}

/**
 * Groups screens and ViewModels into units.
 * @param {string[]} paths - Project paths.
 * @returns {{key: string, feature: string, kind: string, screen: string | null, viewModel: string | null, tests: string[]}[]} Units sorted by feature then key.
 */
export function findScreenUnits(paths) {
  const units = new Map();
  const tests = paths.filter(isTestPath);
  for (const path of paths) {
    if (isTestPath(path)) continue;
    const c = classifyUiFile(path);
    if (!c) continue;
    const unit = units.get(c.key) || units.set(c.key, { key: c.key, feature: featureOf(path), kind: c.kind, screen: null, viewModel: null, tests: [] }).get(c.key);
    if (c.role === 'viewModel') unit.viewModel ||= path;
    else if (!unit.screen) Object.assign(unit, { screen: path, kind: c.kind, feature: featureOf(path) });
  }
  for (const unit of units.values()) {
    unit.tests = tests.filter((t) => t.slice(t.lastIndexOf('/') + 1).startsWith(unit.key)).slice(0, 10);
  }
  return [...units.values()].sort((a, b) => a.feature.localeCompare(b.feature) || a.key.localeCompare(b.key));
}

/**
 * Screens of a repository or of a group with the date of their first file, for the weeks of the Activity section.
 * @param {object} ctx - Repository or group context.
 * @returns {Promise<{key: string, feature: string, created: number, repo?: string}[]>} Screens whose creation is known.
 */
export async function datedScreens(ctx) {
  if (ctx.parts) return (await Promise.all(ctx.parts.map(async (p) => (await datedScreens(p.ctx)).map((s) => ({ ...s, repo: p.repo }))))).flat();
  const histories = await ctx.histories();
  return findScreenUnits(ctx.ownFiles()).filter((u) => u.screen && histories.has(u.screen))
    .map((u) => ({ key: u.key, feature: u.feature, created: histories.get(u.screen).created }));
}

/**
 * Builds the screens section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const histories = await ctx.histories();
  const info = (path) => path && { path, lines: countLines(ctx.readText(path) || ''), ...historyOf(histories, path) };
  const units = findScreenUnits(ctx.ownFiles()).map((u) => ({ ...u, screen: info(u.screen), viewModel: info(u.viewModel) }));
  const features = new Map();
  for (const u of units) features.set(u.feature, (features.get(u.feature) || 0) + 1);
  return {
    units,
    counts: {
      units: units.length,
      paired: units.filter((u) => u.screen && u.viewModel).length,
      screenOnly: units.filter((u) => u.screen && !u.viewModel).length,
      viewModelOnly: units.filter((u) => !u.screen && u.viewModel).length,
    },
    features: [...features].map(([feature, n]) => ({ feature, units: n })).sort((a, b) => b.units - a.units),
  };
}
