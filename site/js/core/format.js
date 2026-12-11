/**
 * @file Generic browser helpers: DOM shortcuts, HTML escaping and number / date formatting.
 * Nothing here knows about the dashboard data.
 */

/**
 * First element matching a CSS selector.
 * @param {string} sel - Selector.
 * @param {ParentNode} [root=document] - Where to search.
 * @returns {Element | null} The element.
 */
export const $ = (sel, root = document) => root.querySelector(sel);

/**
 * All elements matching a CSS selector.
 * @param {string} sel - Selector.
 * @param {ParentNode} [root=document] - Where to search.
 * @returns {Element[]} The elements.
 */
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/**
 * HTML-escapes a value. Every piece of GitHub data inserted with innerHTML must go through it.
 * @param {unknown} s - Value to escape.
 * @returns {string} Safe HTML text.
 */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Formats a number with thousands separators ("1,234"); "—" for null.
 * @param {number | null | undefined} n - Number.
 * @returns {string} Formatted number.
 */
export const fmtNum = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));

/**
 * Formats a date ("7 Nov 2026"); accepts unix seconds or an ISO string; "—" when missing.
 * @param {number | string | null} t - Date.
 * @returns {string} Formatted date.
 */
export function fmtDate(t) {
  if (t == null) return '—';
  const d = typeof t === 'number' ? new Date(t * 1000) : new Date(t);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Relative time ("3 days ago"); accepts unix seconds or an ISO string.
 * @param {number | string | null} t - Date.
 * @param {number} [now=Date.now()] - Reference time in milliseconds.
 * @returns {string} Relative time, or "—".
 */
export function ago(t, now = Date.now()) {
  if (t == null) return '—';
  const ms = typeof t === 'number' ? t * 1000 : Date.parse(t);
  const s = Math.max(0, (now - ms) / 1000);
  const units = [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
  for (const [size, name] of units) if (s >= size) return plural(Math.floor(s / size), name) + ' ago';
  return 'just now';
}

/**
 * "3 issues", "1 issue".
 * @param {number} n - Count.
 * @param {string} word - Singular form.
 * @param {string} [many] - Plural form (default: word + "s").
 * @returns {string} Count with the right form.
 */
export const plural = (n, word, many = `${word}s`) => `${fmtNum(n)} ${n === 1 ? word : many}`;

/**
 * Human file size ("1.2 MB").
 * @param {number} bytes - Size in bytes.
 * @returns {string} Formatted size.
 */
export function fmtBytes(bytes) {
  const units = ['B', 'KB', 'MB', 'GB'];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 10 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

/**
 * Current value of a CSS custom property, e.g. css('--muted'); used to give charts the theme colors.
 * @param {string} name - Property name.
 * @returns {string} The value.
 */
export const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
