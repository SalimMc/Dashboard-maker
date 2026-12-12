/**
 * @file Light / dark theme toggle, shared by both pages. The choice is saved in localStorage; without a
 * saved choice the system preference applies (see css/base.css). The new theme spreads in a circle from the
 * button (View Transitions API); browsers without it, and people who ask for less motion, get a plain switch.
 */

const KEY = 'dashboard-theme';
const SPREAD = { duration: 600, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' };

/**
 * Runs a change of the page and reveals its result in a circle growing from an element.
 * @param {HTMLElement} origin - Element at the center of the circle.
 * @param {() => void} change - Synchronous change of the page.
 * @returns {void}
 */
function spreadFrom(origin, change) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    change();
    return;
  }
  const box = origin.getBoundingClientRect();
  const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const circle = (r) => `circle(${r}px at ${x}px ${y}px)`;
  document.startViewTransition(change).ready
    .then(() => document.documentElement.animate({ clipPath: [circle(0), circle(radius)] }, SPREAD))
    .catch(() => {}); // skipped transition (hidden tab, quick second click): the theme has changed anyway
}

/**
 * Theme chosen by the visitor.
 * @returns {'auto'|'light'|'dark'} "auto" follows the system.
 */
export const themeChoice = () => localStorage.getItem(KEY) || 'auto';

/**
 * Changes the theme and remembers it.
 * @param {'auto'|'light'|'dark'} choice - Theme.
 * @param {HTMLElement} origin - Element the new theme spreads from.
 * @param {() => void} onChange - Called once it is applied.
 * @returns {void}
 */
export function setTheme(choice, origin, onChange) {
  const root = document.documentElement;
  if (choice === 'auto') localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, choice);
  spreadFrom(origin, () => {
    if (choice === 'auto') delete root.dataset.theme;
    else root.dataset.theme = choice;
    onChange();
  });
}

/**
 * Applies the saved theme and wires the toggle button.
 * @param {HTMLElement | null} button - The ◐ button.
 * @param {() => void} [onChange] - Called after a switch (e.g. to redraw charts with the new colors).
 * @returns {void}
 */
export function initTheme(button, onChange = () => {}) {
  const root = document.documentElement;
  if (themeChoice() !== 'auto') root.dataset.theme = themeChoice();
  button?.addEventListener('click', () => {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    setTheme(dark ? 'light' : 'dark', button, onChange);
  });
}
