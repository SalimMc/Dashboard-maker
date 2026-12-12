/**
 * @file Card with one line chart and a switch: per week (or month), or per day.
 */

import { lineChart } from './charts.js';
import { periodLabels, perPeriodName } from './dates.js';
import { t } from './i18n.js';
import { chartBox, controlCard, onSwitch, switcher } from './ui.js';

/**
 * The card; draw its chart with drawPeriods().
 * @param {string} name - Name of the chart, unique in the section.
 * @param {string} title - Title (plain text).
 * @returns {string} HTML.
 */
export const periodCard = (name, title) => controlCard(title, switcher(name, [['period', perPeriodName()], ['day', t('Per day')]], 'period'), chartBox(name));

/**
 * Draws the chart of a periodCard() and wires its switch.
 * @param {HTMLElement} el - Section element.
 * @param {string} name - Name of the chart.
 * @param {object} data - Section data: `weeks` with one array per field, and the same per day in `daily` (with `days`).
 * @param {{label: string, field: string}[]} lines - Lines of the chart.
 * @returns {void}
 */
export function drawPeriods(el, name, data, lines) {
  const draw = (unit) => {
    const [labels, values] = unit === 'day' ? [periodLabels(data.daily.days, 'day'), data.daily] : [periodLabels(data.weeks), data];
    lineChart(name, labels, lines.map((l) => ({ label: l.label, data: values[l.field] })));
  };
  onSwitch(el, name, draw);
  draw('period');
}
