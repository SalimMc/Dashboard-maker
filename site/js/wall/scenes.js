/**
 * @file Scenes of the second screen, shown one after the other on its big part. Each one says a single thing, large enough to be
 * read from the side. A scene is a function of the facts (facts.js) that returns its HTML, or nothing without data.
 */

import { dayClock, skyline } from '../core/figures.js';
import { ago, baseName, esc, fmtBytes, fmtNum } from '../core/format.js';
import { thisPeriod } from '../core/dates.js';
import { count, t } from '../core/i18n.js';
import { itemLink } from '../core/links.js';
import { counter } from '../core/motion.js';
import { avatar, nameOf, person, repoTag } from '../core/ui.js';
import { LIVE } from '../sections/awards-live.js';
import { valueOf, who } from '../sections/ranking.js';

/**
 * Frame of a scene.
 * @param {string} title - Title (plain text).
 * @param {string} body - Body (HTML).
 * @returns {string} HTML.
 */
const scene = (title, body) => `<h2>${esc(title)}</h2>${body}`;

/** Today against an ordinary day, the streak and the last half year. */
function today({ today: day }) {
  if (!day) return '';
  const part = day.usual ? Math.min(100, (day.n / day.usual) * 100) : day.n ? 100 : 0;
  const mood = !day.n ? t('The day is still young.') : day.n >= day.usual * 1.5 ? t('What a day!') : day.n >= day.usual ? t('Better than an ordinary day.') : t('{n} more for an ordinary day.', { n: fmtNum(day.usual - day.n) });
  const what = day.word === 'commit' ? count(day.n, 'commit') : count(day.n, 'contribution');
  return scene(t('Today'), `<div class="wall-day"><div class="wall-ring" style="--part:${part.toFixed(1)}%" role="img" aria-label="${esc(what)}"><b>${counter(day.n)}</b><span>${esc(what.replace(/[\d\s.,  ]+/g, ' ').trim())}</span></div>
    <div class="wall-numbers"><p class="wall-mood">${esc(mood)}</p><dl><div><dt>${esc(t('Ordinary day'))}</dt><dd>${fmtNum(day.usual)}</dd></div><div><dt>${esc(t('Current streak'))}</dt><dd>${day.streak > 1 ? '<i class="flame">🔥</i> ' : ''}${esc(count(day.streak, 'day'))}</dd></div></dl></div></div>
    ${skyline(day.days, (n) => (day.word === 'commit' ? count(n, 'commit') : count(n, 'contribution')))}`);
}

/** People of the week, running. */
function race({ race: people }, page) {
  if (people.length < 2) return '';
  const best = people[0][1] || 1;
  return scene(thisPeriod('Commits'), `<ol class="race">${people.map(([login, n], i) => `<li style="--far:${((n / best) * 100).toFixed(1)}%;--i:${i};--tone:var(--cat-${i + 1})"><span class="race-name"><bdi>${esc(nameOf(login, page.people))}</bdi></span>
    <span class="race-lane"><i><span class="race-face">${avatar(login, page.people) || esc([...nameOf(login, page.people)][0])}</span></i></span><b>${counter(n)}</b></li>`).join('')}</ol>`);
}

/** Pull requests that need somebody, the one that has waited the longest first. */
function reviews({ waiting }, page) {
  if (!waiting) return '';
  if (!waiting.length) return scene(t('To review'), `<div class="wall-empty"><span class="wall-icon">🎉</span><p>${esc(t('No pull request is waiting. Enjoy it.'))}</p></div>`);
  return scene(t('To review'), `<div class="wall-reviews"><b class="wall-big">${counter(waiting.length)}</b><ul class="list">${waiting.slice(0, 5).map((c, i) => `<li style="--i:${i}">${avatar(c.login, page.people)}${itemLink(page, c)}${repoTag(c.repo)}<span class="muted">${esc(ago(c.updated))}</span></li>`).join('')}</ul></div>`);
}

/** The projects, the folders or the languages, turning around the name of the dashboard. */
function galaxy({ planets }, page) {
  if (planets.length < 3) return '';
  const amount = { commit: (n) => count(n, 'commit'), line: (n) => count(n, 'line'), byte: fmtBytes };
  const orbit = ({ name, n, word, size }, i) => `<div class="orbit" style="--r:${36 + (i * 62) / Math.max(1, planets.length - 1)}%;--lap:${38 + i * 17}s;--from:${(i * 137.5) % 360}deg;--size:${(1.6 + size * 3.6).toFixed(2)}em;--tone:var(--cat-${(i % 8) + 1})">
    <span class="planet" title="${esc(amount[word](n))}"><i></i><bdi>${esc(baseName(name))}</bdi></span></div>`;
  return scene(t('Your galaxy'), `<div class="galaxy"><div class="sun"><bdi>${esc(page.title)}</bdi></div>${planets.map(orbit).join('')}</div>`);
}

/** A record somebody can take: another one each time the scene comes back. */
function record({ records }, page, turn) {
  const known = records.filter((r) => LIVE[r.id]);
  if (!known.length) return '';
  const { id, ranking, repo } = known[(turn * 37) % known.length]; // 37: neighbours are about the same thing
  const [icon, name, rule] = LIVE[id];
  return scene(t('Who will take it?'), `<div class="wall-record"><span class="wall-icon">${icon}</span><div><h3>${esc(t(name))}</h3><p class="muted">${esc(t(rule))}</p>${repoTag(repo)}
    <ol>${ranking.slice(0, 3).map((row, i) => `<li class="metal-${3 - i}"><b class="place">${i + 1}</b>${who(row, page)}<b>${esc(valueOf(id, row))}</b></li>`).join('')}</ol></div></div>`);
}

/** When the commits are written, around a clock of 24 hours. */
const hours = ({ hours: perHour }) => (perHour?.some(Boolean) ? scene(t('When commits are written'), `<div class="wall-clock">${dayClock(perHour, t('busiest hour'))}</div>`) : '');

/** Files to change with care. */
function hotspots({ hotspots: files }, page) {
  if (!files.length) return '';
  return scene(t('Handle with care'), `<ul class="wall-files">${files.map((f, i) => `<li style="--i:${i};--heat:${f.score}%"><b>${fmtNum(f.score)}</b><div><strong dir="ltr">${esc(baseName(f.path))}</strong><span class="muted">${esc(`${count(f.commits, 'commit')} · ${count(f.lines, 'line')} · ${count(f.authors, 'author')}`)}</span></div>
    ${f.owners?.[0] ? person(f.owners[0].login, page.people) : ''}${repoTag(f.repo)}</li>`).join('')}</ul>`);
}

/** Scenes in the order of the show. */
export const SCENES = { today, race, reviews, galaxy, record, hours, hotspots };
