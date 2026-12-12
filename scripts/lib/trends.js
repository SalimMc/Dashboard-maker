/**
 * @file Weekly series rebuilt from past events, so that trend charts are complete from the very first build.
 *
 * All functions are pure and work on a list of weeks built by weekGrid(): each value is measured at the end of
 * its week (Sunday 24:00 UTC). Inputs are already-loaded commits, pull requests, issues or dates.
 */

import { isoDay, unix, weekStart } from './time.js';

const WEEK = 7 * 86400;

/** Longest series returned (five years of weeks). */
export const MAX_WEEKS = 260;

/**
 * Weeks from the one containing `from` to the one containing `to`, at most MAX_WEEKS (the most recent ones).
 * @param {number} from - Unix seconds of the first event.
 * @param {number} to - Unix seconds of the last measure (usually now).
 * @returns {{week: string, end: number}[]} Monday as YYYY-MM-DD and end of the week (unix seconds), oldest first.
 */
export function weekGrid(from, to) {
  const out = [];
  for (let w = weekStart(to); w >= weekStart(from) && out.length < MAX_WEEKS; w -= WEEK) out.push({ week: isoDay(w), end: w + WEEK });
  return out.reverse();
}

/**
 * Number of items open at the end of each week (pull requests, issues).
 * @param {{created_at: string, closed_at?: string | null}[]} items - API objects.
 * @param {{end: number}[]} weeks - Grid from weekGrid().
 * @returns {number[]} Open items per week.
 */
export function openPerWeek(items, weeks) {
  const spans = items.map((i) => [unix(i.created_at), i.closed_at ? unix(i.closed_at) : Infinity]);
  return weeks.map(({ end }) => spans.reduce((n, [open, close]) => n + (open < end && close >= end ? 1 : 0), 0));
}

/**
 * Lines at the end of each week, rebuilt backwards from today's count: lines(w) = today - net changes after w.
 * Working backwards keeps the levels right even when the history is cut by limits.commits.
 * @param {object[]} commits - Commits with `time`, `merge` and `files` ({path, add, del}).
 * @param {{end: number}[]} weeks - Grid from weekGrid().
 * @param {number} current - Lines today.
 * @param {(path: string) => boolean} counts - Whether a file is part of this measure.
 * @returns {number[]} Lines per week (never negative).
 */
export function linesPerWeek(commits, weeks, current, counts) {
  const net = new Map();
  for (const c of commits) {
    if (c.merge) continue;
    const delta = c.files.reduce((n, f) => n + (counts(f.path) ? f.add - f.del : 0), 0);
    if (delta) net.set(c.time, (net.get(c.time) || 0) + delta);
  }
  const changes = [...net].sort((a, b) => b[0] - a[0]);
  const out = [];
  let level = current;
  let i = 0;
  for (let w = weeks.length - 1; w >= 0; w--) {
    for (; i < changes.length && changes[i][0] >= weeks[w].end; i++) level -= changes[i][1];
    out.push(Math.max(0, level));
  }
  return out.reverse();
}

/**
 * Running count of distinct keys seen up to the end of each week (contributors, for example).
 * @param {{t: number, key: string}[]} events - Dated keys.
 * @param {{end: number}[]} weeks - Grid from weekGrid().
 * @returns {number[]} Distinct keys per week.
 */
export function distinctPerWeek(events, weeks) {
  const firstSeen = new Map();
  for (const { t, key } of events) if (!firstSeen.has(key) || t < firstSeen.get(key)) firstSeen.set(key, t);
  return cumulativePerWeek([...firstSeen.values()], weeks);
}

/**
 * Running count of dated events up to the end of each week (stars, repositories created…).
 * @param {number[]} times - Unix seconds.
 * @param {{end: number}[]} weeks - Grid from weekGrid().
 * @param {number} [offset] - Count before the first event (events older than the data).
 * @returns {number[]} Cumulative count per week.
 */
export function cumulativePerWeek(times, weeks, offset = 0) {
  const sorted = [...times].sort((a, b) => a - b);
  let i = 0;
  return weeks.map(({ end }) => {
    while (i < sorted.length && sorted[i] < end) i++;
    return offset + i;
  });
}
