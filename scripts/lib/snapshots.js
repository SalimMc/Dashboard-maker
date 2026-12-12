/**
 * @file Daily snapshots kept between builds, in `history.json` on the `data` branch of the dashboard repository.
 *
 * File format (docs/data-format.md#history-file):
 *   { version: 1, target: { kind, repo | login }, snapshots: [{ day: "YYYY-MM-DD", <metric>: number, … }] }
 * Snapshots are sorted by day, one per day (the last build of a day replaces the earlier ones) and capped at
 * MAX_SNAPSHOTS. A file written for another target is ignored, so that retargeting a dashboard starts a new
 * history instead of mixing two projects.
 */

import fs from 'node:fs';
import path from 'node:path';

/** Format version of history.json. */
export const HISTORY_VERSION = 1;

/** Snapshots kept (about four years of daily builds). */
export const MAX_SNAPSHOTS = 1500;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Whether two targets designate the same repository or profile (case-insensitive, like GitHub names).
 * @param {object | undefined} a - Target.
 * @param {object | undefined} b - Target.
 * @returns {boolean} True when they are the same.
 */
export function sameTarget(a, b) {
  if (!a || !b || a.kind !== b.kind) return false;
  const key = (t) => String(t.kind === 'repo' ? t.repo : t.login).toLowerCase();
  return key(a) === key(b);
}

/**
 * Reads the snapshots of a history file's content, keeping only well-formed entries.
 * @param {string | null} text - Content of history.json, or null when there is none.
 * @param {object} target - Target of the dashboard being built.
 * @returns {object[]} Snapshots sorted by day; empty for a missing, invalid or foreign file.
 */
export function parseHistory(text, target) {
  if (!text) return [];
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return [];
  }
  if (raw?.version !== HISTORY_VERSION || !sameTarget(raw.target, target) || !Array.isArray(raw.snapshots)) return [];
  return raw.snapshots.filter((s) => s && DAY_RE.test(s.day)).sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * Adds a snapshot, replacing the one of the same day, and drops the oldest beyond MAX_SNAPSHOTS.
 * @param {object[]} snapshots - Sorted snapshots (not modified).
 * @param {object} snapshot - New snapshot with its `day`.
 * @returns {object[]} New sorted list.
 */
export function mergeSnapshot(snapshots, snapshot) {
  const kept = snapshots.filter((s) => s.day !== snapshot.day);
  kept.push(snapshot);
  kept.sort((a, b) => a.day.localeCompare(b.day));
  return kept.slice(-MAX_SNAPSHOTS);
}

/**
 * Reads the history file of the build, if any.
 * @param {string | null} file - Path given with --history, or null.
 * @param {object} target - Target of the dashboard.
 * @returns {object[]} Previous snapshots (empty without a file).
 */
export function readHistoryFile(file, target) {
  if (!file || !fs.existsSync(file)) return [];
  return parseHistory(fs.readFileSync(file, 'utf8'), target);
}

/**
 * Writes the history file.
 * @param {string} file - Path given with --history.
 * @param {object} target - Target of the dashboard.
 * @param {object[]} snapshots - Snapshots to store.
 * @returns {void}
 */
export function writeHistoryFile(file, target, snapshots) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ version: HISTORY_VERSION, target, snapshots })}\n`);
}
