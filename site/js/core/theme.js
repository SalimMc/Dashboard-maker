/**
 * @file Light / dark theme toggle, shared by both pages. The choice is saved in localStorage; without a
 * saved choice the system preference applies (see css/base.css).
 */

const KEY = 'dashboard-theme';

/**
 * Applies the saved theme and wires the toggle button.
 * @param {HTMLElement | null} button - The ◐ button.
 * @param {() => void} [onChange] - Called after a switch (e.g. to redraw charts with the new colors).
 * @returns {void}
 */
export function initTheme(button, onChange = () => {}) {
  const saved = localStorage.getItem(KEY);
  if (saved) document.documentElement.dataset.theme = saved;
  button?.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme
      ? document.documentElement.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches;
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem(KEY, next);
    onChange();
  });
}
