/**
 * @file Time helpers for the analyzers: weekly buckets, time-zone aware weekday and hour, medians.
 * All timestamps are unix seconds unless the name says otherwise. Weeks start on Monday 00:00 UTC.
 */

const DAY = 86400;
const WEEKDAYS = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

/**
 * Unix seconds of an ISO date string.
 * @param {string | null | undefined} iso - ISO 8601 date.
 * @returns {number | null} Seconds since the epoch, or null when missing.
 */
export function unix(iso) {
  return iso ? Math.floor(Date.parse(iso) / 1000) : null;
}

/**
 * Start of the UTC week (Monday 00:00) containing a timestamp.
 * @param {number} t - Unix seconds.
 * @returns {number} Unix seconds of that Monday.
 */
export function weekStart(t) {
  const day = Math.floor(t / DAY);
  const weekday = (day + 3) % 7; // 1970-01-01 was a Thursday (index 3 when Monday is 0)
  return (day - weekday) * DAY;
}

/**
 * Counts values per week, filling the weeks with no value with zeros.
 * @param {{t: number, v?: number}[]} items - Dated items; `v` is the amount (1 when missing).
 * @param {{from?: number, to?: number}} [range] - Optional bounds (unix seconds) to extend the series.
 * @returns {{week: string, v: number}[]} One entry per week, oldest first; `week` is the Monday as YYYY-MM-DD.
 */
export function weeklySeries(items, range = {}) {
  const sums = new Map();
  for (const { t, v = 1 } of items) {
    const w = weekStart(t);
    sums.set(w, (sums.get(w) || 0) + v);
  }
  if (!sums.size && range.from == null) return [];
  const keys = [...sums.keys()];
  const first = weekStart(range.from ?? Math.min(...keys));
  const last = weekStart(range.to ?? Math.max(...keys));
  const out = [];
  for (let w = first; w <= last; w += 7 * DAY) out.push({ week: isoDay(w), v: sums.get(w) || 0 });
  return out;
}

/**
 * YYYY-MM-DD of a timestamp, in UTC.
 * @param {number} t - Unix seconds.
 * @returns {string} The date.
 */
export function isoDay(t) {
  return new Date(t * 1000).toISOString().slice(0, 10);
}

/**
 * Creates a function giving the weekday (0 = Monday) and hour of a timestamp in a time zone.
 * The formatter is built once, because creating one per call is slow on thousands of commits.
 * @param {string} timeZone - IANA time zone, e.g. "Europe/Zurich".
 * @returns {(t: number) => {weekday: number, hour: number}} The converter.
 */
export function zonedClock(timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', hour: 'numeric', hourCycle: 'h23' });
  return (t) => {
    const parts = fmt.formatToParts(new Date(t * 1000));
    const get = (type) => parts.find((p) => p.type === type).value;
    return { weekday: WEEKDAYS[get('weekday')], hour: Number(get('hour')) % 24 };
  };
}

/**
 * Median of a list of numbers.
 * @param {number[]} values - Numbers, in any order.
 * @returns {number | null} The median, or null for an empty list.
 */
export function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
