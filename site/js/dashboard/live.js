/**
 * @file Keeps an open dashboard up to date: looks for a newer data.json at every round five minutes of the clock
 * (10:00, 10:05…), and when the visitor comes back to the tab. Nothing is asked while the tab is hidden.
 */

const STEP_MS = 5 * 60000;

/**
 * Time left before the next check.
 * @param {number} now - Milliseconds since the epoch.
 * @returns {number} Milliseconds until the next round five minutes, never 0.
 */
export const untilNextCheck = (now) => STEP_MS - (now % STEP_MS);

/**
 * What to do with the data just read.
 * @param {object} shown - data.json on screen.
 * @param {object} found - data.json of the site now.
 * @returns {'keep'|'draw'|'reload'} "reload" when the code of the site changed too, or when the dashboard is no longer configured.
 */
export function updateFor(shown, found) {
  if (found.configured && found.generatedAt === shown.generatedAt) return 'keep';
  return found.configured && found.engine === shown.engine ? 'draw' : 'reload';
}

/**
 * Starts the checks.
 * @param {() => Promise<object>} read - Reads data.json; when it fails, the next check tries again.
 * @param {(found: object) => void} onData - Called with what was read.
 * @returns {void}
 */
export function watchData(read, onData) {
  const check = () => (document.hidden ? null : read().then(onData, () => {})); // offline, or being deployed
  const plan = () => setTimeout(() => {
    check();
    plan();
  }, untilNextCheck(Date.now()));
  plan();
  document.addEventListener('visibilitychange', check);
}
