/**
 * @file The `settings` of the config: allowed values, defaults and validation.
 * Shared between the browser and Node: standard JavaScript only.
 */

import { LOGIN_RE, parseTarget } from './targets.js';

/** Most buddies: their commits are searched one person at a time. */
export const MAX_BUDDIES = 10;

/** Days of the week, Monday first: allowed values of `weekStart`, and the row order of the activity heatmap. */
export const WEEKDAYS = Object.freeze(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);

/** Allowed values of the settings that are a choice. */
export const CHOICES = Object.freeze({
  period: Object.freeze(['week', 'month']), // one point of the charts: a week, or a month from its 1st to its last day
  weekStart: WEEKDAYS,
  dateFormat: Object.freeze(['day-month', 'month-day', 'numeric', 'week-number']), // 7 Dec, Dec 7, 07/12, W50
  clock: Object.freeze(['24h', '12h']),
});

/**
 * Default settings. `account` is the login whose picture and name a group of picked repositories takes: the group
 * was picked from that profile. `buddies` are the logins whose news the second screen of a person shows.
 */
export const DEFAULT_SETTINGS = Object.freeze({
  title: null, timezone: 'UTC', hideBots: true, account: null, period: 'week', weekStart: 'monday', dateFormat: 'day-month', clock: '24h', buddies: Object.freeze([]),
});

/**
 * Whether a string is a time zone name the runtime knows (e.g. "Europe/Zurich").
 * @param {unknown} tz - Candidate time zone.
 * @returns {boolean} True when Intl accepts it.
 */
export function isTimeZone(tz) {
  if (typeof tz !== 'string' || !tz) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads the profiles of buddies.
 * @param {string[]} links - Links or logins.
 * @returns {{logins: string[], wrong: string[]}} Logins, each one once, and what is not a profile.
 */
export function parseBuddies(links) {
  const found = links.map((link) => ({ link, target: parseTarget(link) }));
  const logins = found.filter(({ target }) => target?.kind === 'user').map(({ target }) => target.login);
  return { logins: [...new Map(logins.map((l) => [l.toLowerCase(), l])).values()], wrong: found.filter(({ target }) => target?.kind !== 'user').map(({ link }) => String(link)) };
}

/**
 * Validates the settings of a config and fills in the defaults. Unknown keys are ignored.
 * @param {object | null | undefined} raw - The `settings` value of the file.
 * @param {string[]} errors - Receives a message per invalid value.
 * @returns {typeof DEFAULT_SETTINGS} The settings.
 */
export function readSettings(raw, errors) {
  const s = raw || {};
  const out = { ...DEFAULT_SETTINGS };
  if (s.title != null) out.title = String(s.title).slice(0, 120);
  if (s.timezone != null) isTimeZone(s.timezone) ? (out.timezone = s.timezone) : errors.push(`Unknown time zone "${s.timezone}".`);
  if (s.hideBots != null) out.hideBots = Boolean(s.hideBots);
  if (s.account != null) LOGIN_RE.test(s.account) ? (out.account = s.account) : errors.push('"settings.account" must be a GitHub login.');
  if (s.buddies != null) {
    const { logins, wrong } = parseBuddies(Array.isArray(s.buddies) ? s.buddies : [s.buddies]);
    if (wrong.length || logins.length > MAX_BUDDIES) errors.push(`"settings.buddies" must be a list of ${MAX_BUDDIES} GitHub logins at most.`);
    else out.buddies = logins;
  }
  for (const [key, allowed] of Object.entries(CHOICES)) {
    if (s[key] == null) continue;
    if (allowed.includes(s[key])) out[key] = s[key];
    else errors.push(`"settings.${key}" must be one of ${allowed.join(', ')}.`);
  }
  return out;
}
