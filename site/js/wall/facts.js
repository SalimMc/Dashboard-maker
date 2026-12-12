/**
 * @file What the second screen shows, taken from data.json: the day, the week, what waits for a review, the projects and
 * the records. Every part is optional, because a dashboard only holds the sections that were picked. The dashboard of a person
 * shows what is theirs (owner-facts.js). Pure functions.
 */

import { parseAccount } from '../shared/link-lists.js';
import { dataOf, ownerFacts, ownerOf } from './owner-facts.js';
import { shownVideos } from './videos/list.js';

/** Days the usual day is computed on. */
const RECENT_DAYS = 28;
const MAX_REPOS = 10;
const MAX_PLANETS = 8;
/** Galaxy, in percent of its width: radius of the sun, room for a name under each orbit, widest planet; and the smallest planet, as a part of the biggest. */
const [SUN, GAP, MAX_WIDE, MIN_PLANET] = [8.5, 4, 14, 0.3];
/** Part of a file, in percent, from which it is also the business of the person. */
const MY_SHARE = 25;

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
 * Days of work, oldest first: those of the person the dashboard is about, or of everybody.
 * @param {object} data - data.json content.
 * @returns {{days: [string, number][], word: 'commit'|'contribution'} | null} Count per day, and what is counted.
 */
function workDays(data) {
  const own = dataOf(data, 'work')?.days;
  if (own?.length) return { days: own, word: 'commit' };
  const daily = !ownerOf(data) && dataOf(data, 'trends')?.daily;
  if (daily?.days?.length) return { days: daily.days.map((day, i) => [day, daily.commits[i]]), word: 'commit' };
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
 * The last days, today included.
 * @param {{days: [string, number][], n: number} | null} day - From dayFacts().
 * @param {string} today - Day, YYYY-MM-DD.
 * @param {number} [length=7] - How many.
 * @returns {[string, number][]} Count per day, oldest first.
 */
export function lastDays(day, today, length = 7) {
  const counts = new Map(day?.days);
  return Array.from({ length }, (_, i) => new Date(Date.parse(today) - (length - 1 - i) * 86400000).toISOString().slice(0, 10))
    .map((date) => [date, date === today ? day?.n || 0 : counts.get(date) || 0]);
}

/**
 * Planets of the galaxy: the projects, the folders of the only one, or the languages of a profile.
 * @param {object} data - data.json content.
 * @returns {{name: string, size: number, n: number, word: 'commit'|'line'|'byte'}[]} Biggest first; `size` from 0 to 1.
 */
export function planets(data) {
  const projects = dataOf(data, 'work')?.repos || dataOf(data, 'projects')?.repos;
  const folders = dataOf(data, 'code')?.folders;
  const bodies = projects?.length > 1 ? projects.map((r) => ({ name: r.repo, n: r.commits || 0, word: 'commit' }))
    : folders ? folders.map((f) => ({ name: f.folder, n: f.lines, word: 'line' }))
      : (dataOf(data, 'languages')?.byBytes || []).map((l) => ({ name: l.language, n: l.bytes, word: 'byte' }));
  const shown = bodies.filter((b) => b.n).sort((a, b) => b.n - a.n).slice(0, MAX_PLANETS);
  return shown.map((b) => ({ ...b, size: Math.sqrt(b.n / shown[0].n) }));
}

/**
 * Places the planets so that none ever touches another one: those of an orbit turn together, evenly spaced, and orbits are as
 * far from each other as their biggest planets and a name need. The biggest planet is alone on the first one.
 * @param {{size: number}[]} bodies - From planets(), biggest first.
 * @returns {{far: number, wide: number, from: number, lap: number}[]} The same planets with their distance from the sun and their
 *   width, in percent of the width of the galaxy, their first angle (degrees) and the time of a turn (seconds).
 */
export function orbitsOf(bodies) {
  const rest = bodies.length - 1;
  const second = rest > 3 ? Math.floor(rest / 2) : rest;
  const orbits = [bodies.slice(0, 1), bodies.slice(1, 1 + second), bodies.slice(1 + second)].filter((o) => o.length);
  const sizeOf = (b) => Math.max(MIN_PLANET, b.size);
  const unit = Math.min(MAX_WIDE, (50 - SUN - (orbits.length + 1) * GAP) / orbits.reduce((sum, [first]) => sum + sizeOf(first), 0));
  let edge = SUN;
  return orbits.flatMap((orbit, i) => {
    const widest = sizeOf(orbit[0]) * unit;
    const far = edge + GAP + widest / 2;
    edge = far + widest / 2;
    return orbit.map((b, k) => ({ ...b, far, wide: sizeOf(b) * unit, from: i * 70 + (k * 360) / orbit.length, lap: 44 + i * 26 }));
  });
}

/**
 * Everything the scenes need.
 * @param {object} data - data.json content.
 * @param {string} today - Day, YYYY-MM-DD.
 * @returns {object} Facts; those that are unknown are null or empty. `me` holds those of the person, or is null.
 */
export function wallFacts(data, today) {
  const each = (id) => data.sections.filter((s) => s.id === id && !s.error && (s.repo || data.target.repo)); // not those that merge a group
  const activity = dataOf(data, 'activity');
  const board = dataOf(data, 'pull-requests')?.board;
  const open = (board?.cards || []).filter((c) => !c.merged && c.column !== 'draft');
  const me = ownerFacts(data);
  const heatmap = (me && dataOf(data, 'work')?.heatmap) || activity?.heatmap;
  const ofMine = (h) => !me || h.owners?.some((o) => o.login === me.login && o.share >= MY_SHARE);
  return {
    me,
    buddies: me && data.settings?.buddies?.length ? { logins: data.settings.buddies, news: [] } : null, // read live (buddies.js)
    accounts: me && { list: (data.settings?.accounts || []).map(parseAccount).filter(Boolean), state: {}, missing: new Set() }, // read live (accounts/)
    videos: me && { channels: data.channels || [], list: shownVideos(data.channels || [], {}) }, // then live (videos/)
    today: dayFacts(data, today),
    race: activity?.periods?.at(-1)?.people.slice(0, 6) || [],
    hours: heatmap && [...Array(24).keys()].map((h) => heatmap.reduce((n, day) => n + day[h], 0)),
    waiting: me ? me.waiting : board && open.sort((a, b) => a.updated.localeCompare(b.updated)),
    planets: planets(data),
    records: me ? me.records : each('badges').flatMap((s) => s.data.live.map((badge) => ({ ...badge, repo: s.repo }))),
    written: dataOf(data, 'work')?.add || (activity?.added || []).reduce((a, b) => a + b, 0),
    hotspots: each('code').flatMap((s) => (s.data.hotspots || []).filter((h) => !h.test && ofMine(h)).slice(0, 4).map((h) => ({ ...h, repo: s.repo || data.target.repo }))).sort((a, b) => b.score - a.score).slice(0, 4),
    commits: activity?.recent || dataOf(data, 'work')?.recent || [],
  };
}
