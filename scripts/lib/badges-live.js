/**
 * @file Live badges: records held by the person with the highest value, or the lowest for `lowest` ones. Anybody can still
 * take them. Titles, rules and units are on the site side (site/js/sections/awards-catalog.js). Pure functions.
 */

import { isTestPath, languageOf } from '../../site/js/shared/languages.js';
import { bursts, changed, dayTotals, FIX, moments, OOPS, prefixOf, streakDays } from './commit-facts.js';
import { isSolved } from './items.js';
import { isSourcePath } from './sources.js';
import { unix } from './time.js';

/** Pull requests from which the average length of their titles says something. */
const MIN_TITLES = 3;

/**
 * Groups items by person.
 * @param {object[]} items - Items with `login`.
 * @returns {Map<string, object[]>} login -> their items, in the same order.
 */
function byPerson(items) {
  const groups = new Map();
  for (const x of items) if (x.login) (groups.get(x.login) || groups.set(x.login, []).get(x.login)).push(x);
  return groups;
}

const values = (groups, value) => [...groups].map(([login, items]) => [login, value(items)]);
const sum = (items, value) => items.reduce((n, x) => n + value(x), 0);
const most = (items, value) => items.reduce((n, x) => Math.max(n, value(x)), 0);
const peak = (points) => most(points, (p) => p.v);

/**
 * Languages of the source files someone changed.
 * @param {object[]} commits - Commits.
 * @returns {Set<string>} Languages.
 */
const languagesOf = (commits) => new Set(commits.flatMap((c) => c.files.filter((f) => f.add && isSourcePath(f.path)).map((f) => languageOf(f.path))));

/**
 * Weekday and hour slots where only one person ever committed.
 * @param {object[]} commits - Commits of everybody.
 * @param {Function} clock - zonedClock().
 * @returns {[string, number][]} login -> slots.
 */
function lonelyHours(commits, clock) {
  const slots = new Map();
  for (const c of commits) {
    const { weekday, hour } = clock(c.time);
    const slot = weekday * 24 + hour;
    (slots.get(slot) || slots.set(slot, new Set()).get(slot)).add(c.login);
  }
  return values(byPerson([...slots.values()].filter((s) => s.size === 1).map((s) => ({ login: [...s][0] }))), (own) => own.length);
}

/**
 * Records about commits.
 * @param {object[]} commits - Commits of people, without merges, oldest first.
 * @param {Function} clock - zonedClock().
 * @returns {{id: string, values: [string, number][]}[]} Badges.
 */
function commitRecords(commits, clock) {
  const people = byPerson(commits);
  const when = moments(clock);
  const badge = (id, value) => ({ id, values: values(people, value) });
  const counted = (id, test) => badge(id, (own) => own.filter(test).length);
  const times = (own) => own.map((c) => c.time);
  return [
    badge('commits', (own) => own.length), badge('lines', (own) => sum(own, (c) => c.add)), badge('deleted', (own) => sum(own, (c) => c.del)),
    badge('streak', (own) => peak(streakDays(times(own)))), counted('night', when.night), counted('early', when.early), counted('lunch', when.lunch), counted('weekend', when.weekend),
    badge('burst', (own) => peak(bursts(times(own)))), badge('volcano', (own) => peak(dayTotals(own, changed))), badge('bigbang', (own) => most(own, changed)),
    badge('packer', (own) => most(own, (c) => c.files.length)), counted('small', (c) => changed(c) < 10), counted('tests', (c) => c.files.some((f) => isTestPath(f.path))),
    badge('polyglot', (own) => languagesOf(own).size), badge('prefixes', (own) => new Set(own.map((c) => prefixOf(c.subject)).filter(Boolean)).size),
    counted('oops', (c) => OOPS.test(c.subject)), counted('mirror', when.mirror), counted('lucky', (c) => [7, 77, 777].includes(changed(c))),
    counted('palindrome', (c) => changed(c) >= 10 && String(changed(c)) === [...String(changed(c))].reverse().join('')), { id: 'ghost', values: lonelyHours(commits, clock) },
  ];
}

/**
 * Records about pull requests and issues.
 * @param {object[]} pulls - Pull requests with `login`.
 * @param {object[]} issues - Issues with `login`.
 * @returns {{id: string, values: [string, number][], lowest?: boolean}[]} Badges.
 */
function itemRecords(pulls, issues) {
  const merged = byPerson(pulls.filter((p) => p.merged_at));
  const wait = (p) => unix(p.merged_at) - unix(p.created_at);
  const solved = byPerson(issues.filter(isSolved).flatMap((i) => (i.assignees || []).map((a) => ({ login: a.login, time: unix(i.closed_at) - unix(i.created_at) }))));
  const titles = values(byPerson(pulls), (own) => (own.length < MIN_TITLES ? 0 : Math.round(sum(own, (p) => p.title.length) / own.length)));
  const named = (pattern) => values(byPerson(pulls.filter((p) => pattern.test(p.title))), (own) => own.length);
  return [
    { id: 'merged', values: values(merged, (own) => own.length) }, { id: 'speedrun', values: values(merged, (own) => Math.min(...own.map(wait))), lowest: true },
    { id: 'snail', values: values(merged, (own) => most(own, wait)) }, { id: 'graveyard', values: values(byPerson(pulls.filter((p) => p.state === 'closed' && !p.merged_at)), (own) => own.length) },
    { id: 'bugs', values: named(FIX) }, { id: 'refactor', values: named(/\b(refactor\w*|clean\w*)\b/i) }, { id: 'features', values: named(/\b(add\w*|feat\w*|implement\w*)\b/i) },
    { id: 'novelist', values: titles }, { id: 'solved', values: values(solved, (own) => own.length) }, { id: 'coldcase', values: values(solved, (own) => most(own, (i) => i.time)) },
    { id: 'opened', values: values(byPerson(issues), (own) => own.length) },
  ];
}

/**
 * Every live badge somebody holds.
 * @param {{commits: object[], pulls: object[], issues: object[]}} work - Commits without merges, oldest first; API items with `login`.
 * @param {Function} clock - zonedClock().
 * @param {(login: string) => boolean} hidden - People left out (bots).
 * @returns {{id: string, lowest?: boolean, ranking: [string, number][]}[]} Badges with everybody's value, the holder first.
 */
export function liveBadges({ commits, pulls, issues }, clock, hidden) {
  return [...commitRecords(commits, clock), ...itemRecords(pulls, issues)].map(({ values: all, ...badge }) => ({
    ...badge, ranking: all.filter(([login, v]) => !hidden(login) && (badge.lowest ? v >= 0 : v > 0)).sort((a, b) => (badge.lowest ? a[1] - b[1] : b[1] - a[1])),
  })).filter((b) => b.ranking.length);
}
