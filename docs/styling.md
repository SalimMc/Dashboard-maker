# Styling guide

How the look of the site is organized, and how to change it without breaking a theme, a page or a chart.

## Where things live

| File | Content |
|---|---|
| `site/css/base.css` | design tokens (colors, radius, shadow) for light and dark themes; elements shared by both pages: top bar, cards, grids, pills, buttons |
| `site/css/dashboard.css` | dashboard page only: tabs, KPIs, tables, people, charts, heatmap, calendar, screen units |
| `site/css/setup.css` | setup page only: links, cells to tick, section table, display card |
| `site/logo.svg` | generic logo: top bar and browser tab of dashboards about repositories |
| `site/js/core/identity.js` | name and picture: the GitHub picture of the profile or organization, the logo otherwise |
| `site/js/core/dates.js` | every date, hour and period label, written as `settings` asks: never format a date elsewhere |
| `site/js/core/ui.js` | HTML building blocks: `card`, `kpis`, `table`, `pill`, `person`, `barList`, `chartBox`… |
| `site/js/core/links.js` | links to files and commits on GitHub, for repository and group dashboards (`fileLink`, `commitUrl`) |
| `site/js/core/charts.js` | every chart: Chart.js defaults (grid, ticks, legend), `lineChart`, `barChart`, `doughnut`, `heatmap`, `calendar` |
| `site/js/core/theme.js` | the theme button (`<html data-theme>`); the new theme spreads in a circle from the button (View Transitions), or changes at once where that is not supported or motion is reduced |

## Rules

1. **Tokens only.** Colors, radius and shadow come from `var(--token)`, never raw values in rules or in
   JavaScript. A new color is a new token, defined for light (`:root`) **and** dark (both dark blocks of
   `base.css`: the system-preference one and `[data-theme="dark"]`, which must stay identical).
   The dark theme is near-black (`--bg`): cards stand out by their border, not by a lighter background.
2. **Series colors** are `--cat-1` … `--cat-8`, read by `seriesColor(i)`. Change the palette there; charts,
   legends and doughnuts follow.
3. **One building block per pattern.** A card is `card()`, a number tile is `kpis()`, a chart is
   `chartBox()` + a `core/charts.js` function. Renderers compose them and add no CSS of their own. When a
   pattern is missing, add it to `ui.js` / `charts.js` (and its CSS to `base.css` or `dashboard.css`) so every
   section can use it.
4. **Change a pattern in one place.** Restyling cards, KPIs or charts means editing the block and its CSS,
   never patching sections one by one.
5. **Chart defaults are global** (`drawChart`): grid, tick colors, integer ticks, legend hidden for a single
   series. Per-chart options are for real exceptions.
6. **Responsive**: grids collapse to one column on narrow screens (`@media` at the end of each file); check
   a phone width (375 px) after a change.
7. **Animations are short and optional**: every transition has a `prefers-reduced-motion` counterpart.
8. **Check both themes and both pages** in the browser (`npm run build && npm run serve`, theme button,
   `setup.html`) before committing a visual change.
