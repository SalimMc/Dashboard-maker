/**
 * @file Chart helpers on top of Chart.js (loaded from cdnjs as the global `Chart`), plus two HTML
 * visualizations that need no library: the weekday × hour heatmap and the contribution calendar.
 * Charts take their colors from the CSS tokens so they follow the theme.
 */

import { fmtHour, weekdayOrder } from './dates.js';
import { $, css, esc } from './format.js';

const charts = new Map();
let root = null;

/**
 * Sets the element whose charts are drawn from now on, and frees the charts drawn before.
 * @param {HTMLElement} el - Section element; chartBox() canvases are looked up inside it.
 * @returns {void}
 */
export function drawIn(el) {
  for (const chart of charts.values()) chart.destroy();
  charts.clear();
  root = el;
}

/**
 * Color of the n-th series (cycles through --cat-1 … --cat-8).
 * @param {number} i - Series index.
 * @returns {string} CSS color.
 */
export const seriesColor = (i) => css(`--cat-${(i % 8) + 1}`);

/**
 * Draws (or redraws) a chart in the canvas made by chartBox().
 * @param {string} id - Chart name.
 * @param {object} config - Chart.js configuration (type, data, options).
 * @returns {object | null} The Chart instance, or null when the canvas or Chart.js is missing.
 */
export function drawChart(id, config) {
  const canvas = root && $(`[data-chart="${id}"]`, root);
  if (!canvas || !window.Chart) return null;
  charts.get(id)?.destroy();
  const grid = css('--border');
  const text = css('--muted');
  const scales = config.type === 'doughnut' ? {} : {
    x: { stacked: config.stacked, grid: { color: grid }, ticks: { color: text, maxRotation: 0, autoSkip: true } },
    y: { stacked: config.stacked, grid: { color: grid }, ticks: { color: text, precision: 0 }, beginAtZero: true }, // values are counts
  };
  const chart = new window.Chart(canvas, {
    type: config.type,
    data: config.data,
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, indexAxis: config.horizontal ? 'y' : 'x',
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: text, boxWidth: 12 } } },
      scales,
      ...config.options,
    },
  });
  charts.set(id, chart);
  return chart;
}

/**
 * Options hiding the legend when there is a single series (the card title already names it).
 * @param {object[]} series - Series of the chart.
 * @returns {object} Chart.js options.
 */
const singleSeries = (series) => (series.length === 1 ? { plugins: { legend: { display: false } } } : {});

/**
 * Line (or area) chart of several series sharing the same labels.
 * @param {string} id - Chart name.
 * @param {string[]} labels - X labels.
 * @param {{label: string, data: number[]}[]} series - Series.
 * @param {{fill?: boolean, stacked?: boolean}} [opts] - Area and stacking.
 * @returns {object | null} The chart.
 */
export function lineChart(id, labels, series, { fill = false, stacked = false } = {}) {
  return drawChart(id, {
    type: 'line', stacked,
    data: { labels, datasets: series.map((s, i) => ({ ...s, borderColor: seriesColor(i), backgroundColor: `${seriesColor(i)}55`, fill, tension: 0.25, pointRadius: labels.length === 1 ? 4 : 0, borderWidth: 2 })) },
    options: singleSeries(series),
  });
}

/**
 * Bar chart.
 * @param {string} id - Chart name.
 * @param {string[]} labels - Category labels.
 * @param {{label: string, data: number[]}[]} series - Series.
 * @param {{horizontal?: boolean, stacked?: boolean}} [opts] - Orientation and stacking.
 * @returns {object | null} The chart.
 */
export function barChart(id, labels, series, { horizontal = false, stacked = false } = {}) {
  return drawChart(id, {
    type: 'bar', horizontal, stacked,
    data: { labels, datasets: series.map((s, i) => ({ ...s, backgroundColor: seriesColor(i), borderRadius: 4 })) },
    options: singleSeries(series),
  });
}

/**
 * Doughnut chart.
 * @param {string} id - Chart name.
 * @param {string[]} labels - Slice labels.
 * @param {number[]} values - Slice values.
 * @returns {object | null} The chart.
 */
export function doughnut(id, labels, values) {
  return drawChart(id, {
    type: 'doughnut',
    data: { labels, datasets: [{ data: values, backgroundColor: labels.map((_, i) => seriesColor(i)), borderWidth: 0 }] },
    options: { plugins: { legend: { position: 'right', labels: { color: css('--muted'), boxWidth: 12 } } } },
  });
}

/**
 * Weekday × hour heatmap as an HTML table (stronger = more), first day of the week first.
 * @param {number[][]} grid - 7 rows (Monday first) of 24 values.
 * @returns {string} HTML.
 */
export function heatmap(grid) {
  const max = Math.max(1, ...grid.flat());
  const head = `<tr><th></th>${[0, 3, 6, 9, 12, 15, 18, 21].map((h) => `<th colspan="3">${fmtHour(h).replace(':00', '')}</th>`).join('')}</tr>`;
  const rows = weekdayOrder().map(({ index, name }) => `<tr><th>${name}</th>${grid[index].map((v, h) => `<td title="${name} ${fmtHour(h)} · ${v}"
    style="background:color-mix(in srgb, var(--accent) ${Math.round((v / max) * 100)}%, var(--surface2))"></td>`).join('')}</tr>`).join('');
  return `<div class="table-box"><table class="heatmap">${head}${rows}</table></div>`;
}

/**
 * GitHub-style contribution calendar: one column per week, one cell per day.
 * @param {[string, number][]} days - [YYYY-MM-DD, count] in chronological order.
 * @returns {string} HTML.
 */
export function calendar(days) {
  if (!days.length) return '<div class="empty">No contributions.</div>';
  const max = Math.max(1, ...days.map((d) => d[1]));
  const level = (n) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)));
  const weekday = (new Date(`${days[0][0]}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const firstWeekday = weekdayOrder().findIndex((d) => d.index === weekday);
  const cells = [...Array(firstWeekday).fill(null), ...days];
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return `<div class="calendar">${weeks.map((w) => `<div>${w.map((d) => (d ? `<i class="l${level(d[1])}" title="${esc(d[0])}: ${d[1]}"></i>` : '<i style="visibility:hidden"></i>')).join('')}</div>`).join('')}</div>`;
}
