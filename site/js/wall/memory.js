/**
 * @file What the second screen remembers in the browser of the visitor: the last answers of other sites. They show at once when the
 * screen opens again, tell what changed since the last visit, and are shared by the open tabs, which spares requests.
 */

/**
 * Reads a memory.
 * @param {string} key - Key of localStorage.
 * @returns {Record<string, object>} What was saved; nothing when it is missing or not ours.
 */
export function readMemory(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

/**
 * Saves entries in a memory, and forgets what is not followed any more.
 * @param {string} key - Key of localStorage.
 * @param {Record<string, object>} entries - Entries to save.
 * @param {string[]} followed - Keys of the entries to keep.
 * @returns {void}
 */
export function saveMemory(key, entries, followed) {
  const all = { ...readMemory(key), ...entries };
  try {
    localStorage.setItem(key, JSON.stringify(Object.fromEntries(Object.entries(all).filter(([id]) => followed.includes(id)))));
  } catch {
    // full or forbidden: the screen goes on without memory
  }
}
