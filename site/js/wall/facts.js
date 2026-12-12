/**
 * @file What the second screen shows, taken from data.json: the day, the week, what waits for a review, the projects and
 * the records. Every part is optional, because a dashboard only holds the sections that were picked. Pure functions.
 */

/** Days the usual day is computed on. */
const RECENT_DAYS = 28;
const MAX_REPOS = 10;
const MAX_PLANETS = 8;

/**
 * Data of a section, first about the whole dashboard.
 * @param {object} data - data.json content.
 * @param {string} id - Section id.
 * @returns {object | undefined} Its data, when it was built.
 */
const dataOf = (data, id) => data.sections.find((s) => s.id === id && !s.repo && !s.error)?.data;

/**
 * Repositories followed live: those with the most commits in the current period first, then the ones pushed last.
 * @param {object} data - data.json content.
 * @returns {string[]} "owner/name", ten at most.
 */
export function wallRepos(data) {
  const { target, known = {} } = data;
  const listed = target.repo ? [target.repo] : target.repos || dataOf(data, 'projects')?.repos.map((r) => r.repo) || dataOf(data, 'repositories')?.recent.map((r) => r.full) || [];
  const pushed = (repo) => known[`repo:${repo.toLowerCase()}`]?.pushed || '';
  const busy = new Map(dataOf(data, 'activity')?.periods?.at(-1)?.repos);
  return [...listed].sort((a, b) => (busy.get(b) || 0) - (busy.get(a) || 0) || pushed(b).localeCompare(pushed(a))).slice(0, MAX_REPOS);
}

/**
 * Days of work, oldest first.
 * @param {object} data - data.json content.
 * @returns {{days: [string, number][], word: 'commit'|'contribution'} | null} Count per day, and what is counted.
 */
function workDays(data) {
  const daily = dataOf(data, 'trends')?.daily;
  if (daily?.days?.length) return { days: daily.days.map((day, i) => [day, daily.commits[i]]), word: 'commit' };
  const own = dataOf(data, 'work')?.days;
  if (own?.length) return { days: own, word: 'commit' };
  const days = dataOf(data, 'contributions')?.days;
  return days?.length ? { days, word: 'contribution' } : null;
}

/**
 * The day compared with the usual ones.
 * @param {object} data - data.json content.
 * @param {string} today - Day, YYYY-MM-DD.
 * @returns {{n: number, usual: number, streak: number, days: [string, number][], word: string} | null} Count of today, of an
 *   ordinary day of work, days in a row with some (today is not missing until it is over), and every day.
 */
export function dayFacts(data, today) {
  const work = workDays(data);
  if (!work) return null;
  const before = work.days.filter(([day]) => day < today);
  const busy = before.slice(-RECENT_DAYS).map(([, n]) => n).filter(Boolean);
  const n = work.days.find(([day]) => day === today)?.[1] || 0;
  const counts = new Map(work.days);
  let streak = n ? 1 : 0;
  for (let at = Date.parse(today) - 86400000; counts.get(new Date(at).toISOString().slice(0, 10)); at -= 86400000) streak++;
  return { ...work, n, usual: busy.length ? Math.round(busy.reduce((a, b) => a + b, 0) / busy.length) : 0, streak };
}

/**
 * Planets of the galaxy: the projects, the folders of the only one, or the languages of a profile.
 * @param {object} data - data.json content.
 * @returns {{name: string, size: number, n: number, word: 'commit'|'line'|'byte'}[]} Biggest first; `size` from 0 to 1.
 */
export function planets(data) {
  const projects = dataOf(data, 'projects')?.repos || dataOf(data, 'work')?.repos;
  const folders = dataOf(data, 'code')?.folders;
  const bodies = projects?.length > 1 ? projects.map((r) => ({ name: r.repo, n: r.commits || 0, word: 'commit' }))
    : folders ? folders.map((f) => ({ name: f.folder, n: f.lines, word: 'line' }))
      : (dataOf(data, 'languages')?.byBytes || []).map((l) => ({ name: l.language, n: l.bytes, word: 'byte' }));
  const shown = bodies.filter((b) => b.n).sort((a, b) => b.n - a.n).slice(0, MAX_PLANETS);
  return shown.map((b) => ({ ...b, size: Math.sqrt(b.n / shown[0].n) }));
}

/**
 * Everything the scenes need.
 * @param {object} data - data.json content.
 * @param {string} today - Day, YYYY-MM-DD.
 * @returns {object} Facts; those that are unknown are null or empty.
 */
export function wallFacts(data, today) {
  const each = (id) => data.sections.filter((s) => s.id === id && !s.error && (s.repo || data.target.repo)); // not those that merge a group
  const activity = dataOf(data, 'activity');
  const board = dataOf(data, 'pull-requests')?.board;
  const open = (board?.cards || []).filter((c) => !c.merged && c.column !== 'draft');
  return {
    today: dayFacts(data, today),
    race: activity?.periods?.at(-1)?.people.slice(0, 6) || [],
    hours: activity && [...Array(24).keys()].map((h) => activity.heatmap.reduce((n, day) => n + day[h], 0)),
    waiting: board && open.sort((a, b) => a.updated.localeCompare(b.updated)),
    planets: planets(data),
    records: each('badges').flatMap((s) => s.data.live.map((badge) => ({ ...badge, repo: s.repo }))),
    hotspots: each('code').flatMap((s) => (s.data.hotspots || []).filter((h) => !h.test).slice(0, 4).map((h) => ({ ...h, repo: s.repo || data.target.repo }))).sort((a, b) => b.score - a.score).slice(0, 4),
    commits: activity?.recent || dataOf(data, 'work')?.recent || [],
  };
}
