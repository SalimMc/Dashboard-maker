/**
 * @file Dates, hours and chart periods written the way the settings ask (site/js/shared/settings.js).
 * The page calls setDateStyle() once, then every renderer uses the same functions without passing settings around.
 */

import { DEFAULT_SETTINGS, WEEKDAYS } from '../shared/settings.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86400000;
let style = DEFAULT_SETTINGS;

/**
 * Sets how dates are written from now on.
 * @param {object} [settings] - Dashboard settings; missing keys take their default.
 * @returns {void}
 */
export function setDateStyle(settings = {}) {
  style = { ...DEFAULT_SETTINGS, ...settings };
}

const pad = (n) => String(n).padStart(2, '0');

/**
 * ISO week number; a week starting on another day than Monday takes the number of its fourth day.
 * @param {Date} start - First day of the week.
 * @returns {{week: number, year: number}} Number, and the year it belongs to.
 */
function weekNumber(start) {
  const middle = new Date(start.getTime() + 3 * DAY_MS);
  const year = middle.getUTCFullYear();
  return { week: Math.floor((middle - Date.UTC(year, 0, 1)) / DAY_MS / 7) + 1, year };
}

/**
 * Writes a day of the calendar (UTC fields).
 * @param {Date} d - Day.
 * @param {boolean} withYear - Whether to add the year.
 * @returns {string} "7 Dec 2026", "Dec 7, 2026" or "07/12/2026"; week numbers are for periods only.
 */
function writeDay(d, withYear) {
  const [day, month, year] = [d.getUTCDate(), d.getUTCMonth(), d.getUTCFullYear()];
  if (style.dateFormat === 'numeric') return `${pad(day)}/${pad(month + 1)}${withYear ? `/${year}` : ''}`;
  if (style.dateFormat === 'month-day') return `${MONTHS[month]} ${day}${withYear ? `, ${year}` : ''}`;
  return `${day} ${MONTHS[month]}${withYear ? ` ${year}` : ''}`;
}

/**
 * Formats a date ("7 Nov 2026"); accepts unix seconds or an ISO string; "—" when missing.
 * @param {number | string | null} t - Date.
 * @returns {string} Formatted date.
 */
export function fmtDate(t) {
  if (t == null) return '—';
  const d = typeof t === 'number' ? new Date(t * 1000) : new Date(t);
  return writeDay(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), true); // the visitor's day
}

/**
 * Chart labels of days or periods. The year is added when they are not all in the same one.
 * @param {string[]} starts - First day of each period (YYYY-MM-DD), oldest first.
 * @param {'week'|'month'|'day'} [unit] - What each label stands for; the period of the settings by default.
 * @returns {string[]} Labels such as "7 Dec", "W50" or "Dec 2026".
 */
export function periodLabels(starts, unit = style.period) {
  const withYear = starts.length > 0 && starts[0].slice(0, 4) !== starts[starts.length - 1].slice(0, 4);
  return starts.map((iso) => {
    const d = new Date(`${iso}T00:00:00Z`);
    if (unit === 'month') return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    if (unit === 'week' && style.dateFormat === 'week-number') {
      const { week, year } = weekNumber(d);
      return `W${week}${withYear ? ` ${year}` : ''}`;
    }
    return writeDay(d, withYear);
  });
}

/**
 * "per week" or "per month", for chart titles.
 * @returns {string} The words.
 */
export const perPeriod = () => `per ${style.period}`;

/**
 * Name of the period, for labels.
 * @returns {string} "Weeks" or "Months".
 */
export const periodsName = () => (style.period === 'month' ? 'Months' : 'Weeks');

/**
 * An hour of the day.
 * @param {number} hour - 0 to 23.
 * @returns {string} "14:00" or "2 PM".
 */
export const fmtHour = (hour) => (style.clock === '12h' ? `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}` : `${hour}:00`);

/**
 * Date and time of an instant, in the time zone of the dashboard.
 * @param {string} iso - ISO date.
 * @returns {string} For example "12 Dec 2026, 14:30".
 */
export function fmtDateTime(iso) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: style.timezone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(iso));
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const hour = get('hour');
  const time = style.clock === '12h' ? `${hour % 12 || 12}:${pad(get('minute'))} ${hour < 12 ? 'AM' : 'PM'}` : `${pad(hour)}:${pad(get('minute'))}`;
  return `${writeDay(new Date(Date.UTC(get('year'), get('month') - 1, get('day'))), true)}, ${time}`;
}

/**
 * Days of the week in display order.
 * @returns {{index: number, name: string}[]} Index in WEEKDAYS (Monday = 0) and short name, first day of the week first.
 */
export function weekdayOrder() {
  const first = WEEKDAYS.indexOf(style.weekStart);
  return WEEKDAYS.map((_, i) => (first + i) % 7).map((index) => ({ index, name: WEEKDAYS[index][0].toUpperCase() + WEEKDAYS[index].slice(1, 3) }));
}
