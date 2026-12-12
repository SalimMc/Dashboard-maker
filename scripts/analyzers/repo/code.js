/**
 * @file "Code" section: size of the code base and where the work happens.
 *
 * Output:
 *   { files, lines, testFiles, testLines,
 *     languages: [{ language, files, lines }] (by lines),
 *     folderBase: string (see focusFolder()), folders: [{ folder, files, lines }] (production subfolders of folderBase, by lines),
 *     biggest: [{ path, lines }] (15),
 *     hotspots: [{ path, commits, last: unix, lines, score }] (15, see hotspotScores()) }
 * Only source files (known language, see shared/languages.js) under 1 MB are counted.
 */

import { isIgnoredPath, isTestPath, languageOf } from '../../../site/js/shared/languages.js';

const HALF_LIFE_DAYS = 30;

/**
 * Number of lines of a text.
 * @param {string} text - File content.
 * @returns {number} Lines, counting a last line without newline.
 */
export function countLines(text) {
  if (!text) return 0;
  let n = 0;
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) n++;
  return text.endsWith('\n') ? n : n + 1;
}

/**
 * Ranks files by recent activity: each commit touching a file is worth 1, halved every HALF_LIFE_DAYS days.
 * @param {object[]} commits - Commits with `files` and `time`.
 * @param {Set<string>} existing - Paths that still exist (deleted files are skipped).
 * @param {number} now - Reference time, unix seconds.
 * @returns {Map<string, {commits: number, last: number, heat: number}>} Activity per path.
 */
export function hotspotScores(commits, existing, now) {
  const out = new Map();
  for (const c of commits) {
    if (c.merge) continue;
    const weight = 0.5 ** ((now - c.time) / 86400 / HALF_LIFE_DAYS);
    for (const f of c.files) {
      if (!existing.has(f.path)) continue;
      const e = out.get(f.path) || out.set(f.path, { commits: 0, last: 0, heat: 0 }).get(f.path);
      e.commits++;
      e.last = Math.max(e.last, c.time);
      e.heat += weight;
    }
  }
  return out;
}

/**
 * Finds the folder where the code really branches out: starting at the root, goes down while a single
 * subfolder holds at least 80% of the lines (app/src/main/java/com/acme/… in an Android project).
 * @param {Map<string, number>} lines - Path -> lines (production files).
 * @returns {string} The folder, "" for the root, otherwise ending with "/".
 */
export function focusFolder(lines) {
  const total = [...lines.values()].reduce((a, b) => a + b, 0);
  let base = '';
  for (;;) {
    const children = new Map();
    for (const [p, n] of lines) {
      if (!p.startsWith(base)) continue;
      const rest = p.slice(base.length);
      if (!rest.includes('/')) continue;
      const child = rest.slice(0, rest.indexOf('/') + 1);
      children.set(child, (children.get(child) || 0) + n);
    }
    const [top] = [...children].sort((a, b) => b[1] - a[1]);
    if (!top || top[1] < total * 0.8 || children.size === 0) return base;
    base += top[0];
  }
}

/**
 * Adds `lines` to a group entry of a map, creating it on first use.
 * @param {Map<string, object>} map - Groups.
 * @param {string} key - Group name.
 * @param {string} field - Name of the key field in the entry.
 * @param {number} lines - Lines of the file.
 * @returns {void}
 */
function addTo(map, key, field, lines) {
  const e = map.get(key) || map.set(key, { [field]: key, files: 0, lines: 0 }).get(key);
  e.files++;
  e.lines += lines;
}

const lineCache = new WeakMap();

/**
 * Lines of every source file of the repository (known language, notebooks excluded, readable as text).
 * Cached per context, as the Code, Trends and Projects sections need it; a group context reuses the counts of
 * its members (scripts/lib/group-context.js), with prefixed paths, so no file is read twice.
 * @param {object} ctx - Repository or group context.
 * @returns {Map<string, number>} Path -> lines.
 */
export function sourceLines(ctx) {
  if (lineCache.has(ctx)) return lineCache.get(ctx);
  const lines = new Map();
  if (ctx.parts) {
    for (const part of ctx.parts) for (const [p, n] of sourceLines(part.ctx)) lines.set(`${part.repo}/${p}`, n);
  } else {
    for (const p of ctx.ownFiles()) {
      if (!isSourcePath(p)) continue;
      const text = ctx.readText(p);
      if (text != null) lines.set(p, countLines(text));
    }
  }
  lineCache.set(ctx, lines);
  return lines;
}

/**
 * Whether a path is counted as source code by the Code and Trends sections.
 * @param {string} path - Repository-relative path.
 * @returns {boolean} True for the project's own files in a known language other than notebooks
 *   (dependencies and build output excluded).
 */
export function isSourcePath(path) {
  const language = languageOf(path);
  return Boolean(language) && language !== 'Jupyter Notebook' && !isIgnoredPath(path);
}

/**
 * Builds the code section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const lines = sourceLines(ctx);
  const languages = new Map();
  const folders = new Map();
  let testFiles = 0;
  let testLines = 0;
  const production = new Map();
  for (const [p, n] of lines) {
    addTo(languages, languageOf(p), 'language', n);
    if (isTestPath(p)) {
      testFiles++;
      testLines += n;
    } else production.set(p, n);
  }
  const folderBase = focusFolder(production);
  for (const [p, n] of production) {
    const rest = p.slice(folderBase.length);
    addTo(folders, rest.includes('/') ? rest.slice(0, rest.indexOf('/')) : '(files here)', 'folder', n);
  }
  const commits = await ctx.commits();
  const now = commits.length ? commits[0].time : Math.floor(Date.now() / 1000);
  const activity = hotspotScores(commits, new Set(lines.keys()), now);
  const maxHeat = [...activity.values()].reduce((m, a) => Math.max(m, a.heat), 1e-9);
  const byLines = (a, b) => b.lines - a.lines;
  return {
    files: lines.size,
    lines: [...lines.values()].reduce((a, b) => a + b, 0),
    testFiles,
    testLines,
    languages: [...languages.values()].sort(byLines),
    folderBase,
    folders: [...folders.values()].sort(byLines).slice(0, 15),
    biggest: [...lines].map(([path, n]) => ({ path, lines: n })).sort(byLines).slice(0, 15),
    hotspots: [...activity].map(([path, a]) => ({ path, commits: a.commits, last: a.last, lines: lines.get(path), score: Math.round((a.heat / maxHeat) * 100) }))
      .sort((a, b) => b.score - a.score || b.commits - a.commits).slice(0, 15),
  };
}
