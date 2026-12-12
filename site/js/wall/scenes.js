/**
 * @file Scenes of the second screen, shown one after the other on its big part. Each one says a single thing, large enough to be
 * read from the side. A scene is a function of the facts (facts.js) that returns its HTML, or nothing without data. Those
 * about what a person has to do or has won are in scenes-owner.js.
 */

import { dayClock, skyline } from '../core/figures.js';
import { baseName, esc, fmtBytes, fmtNum } from '../core/format.js';
import { fmtDate, thisPeriod, weekdayName } from '../core/dates.js';
import { count, t } from '../core/i18n.js';
import { counter } from '../core/motion.js';
import { avatar, nameOf, person, repoTag } from '../core/ui.js';
import { lastDays, orbitsOf } from './facts.js';
import { scene } from './scene.js';
import { goals, issues, pulls, record, reviews, year } from './scenes-owner.js';

/** Lines on a printed page, pages of a novel, and most books drawn. */
const [PAGE, NOVEL, MAX_BOOKS] = [50, 300, 60];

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

/** The last seven days, one column each. */
function days({ today: day, me }) {
  if (!day) return '';
  const now = new Date().toISOString().slice(0, 10);
  const [before, week] = [lastDays(day, now, 14).slice(0, 7), lastDays(day, now)];
  const total = (list) => list.reduce((sum, [, n]) => sum + n, 0);
  if (!total(week)) return '';
  const best = Math.max(...week.map(([, n]) => n));
  const say = (n) => (day.word === 'commit' ? count(n, 'commit') : count(n, 'contribution'));
  return scene(me ? t('Your last 7 days') : t('The last 7 days'), `<p class="wall-sum"><b>${esc(say(total(week)))}</b> <span class="muted">${esc(t('{n} the 7 days before', { n: fmtNum(total(before)) }))}</span></p>
    <ol class="wall-days">${week.map(([date, n], i) => `<li class="${[n === best && 'best', date === now && 'now'].filter(Boolean).join(' ')}" style="--i:${i};--high:${((n / best) * 100).toFixed(1)}%" title="${esc(`${fmtDate(date)} · ${say(n)}`)}">
      <div><b>${counter(n)}</b><i></i></div><span>${esc(weekdayName((new Date(date).getUTCDay() + 6) % 7))}</span>${date === now ? `<span class="today">${esc(t('Today'))}</span>` : ''}</li>`).join('')}</ol>`);
}

/** People of the week, running. */
function race({ race: people, me }, page) {
  if (people.length < 2) return '';
  const best = people[0][1] || 1;
  return scene(me ? thisPeriod('Commits in your repositories') : thisPeriod('Commits'), `<ol class="race">${people.map(([login, n], i) => `<li style="--far:${((n / best) * 100).toFixed(1)}%;--i:${i};--tone:var(--cat-${i + 1})"><span class="race-name"><bdi>${esc(nameOf(login, page.people))}</bdi></span>
    <span class="race-lane"><i><span class="race-face">${avatar(login, page.people) || esc([...nameOf(login, page.people)][0])}</span></i></span><b>${counter(n)}</b></li>`).join('')}</ol>`);
}

/** The projects, the folders or the languages, turning around the name of the dashboard. */
function galaxy({ planets }, page) {
  if (planets.length < 3) return '';
  const amount = { commit: (n) => count(n, 'commit'), line: (n) => count(n, 'line'), byte: fmtBytes };
  const placed = orbitsOf(planets);
  const rings = [...new Set(placed.map((p) => p.far))].map((far) => `<div class="ring-line" style="--far:${far.toFixed(2)}"></div>`);
  const orbit = ({ name, n, word, far, wide, from, lap }, i) => `<div class="orbit" style="--far:${far.toFixed(2)};--lap:${lap}s;--from:${from.toFixed(1)}deg;--size:${wide.toFixed(2)}cqw;--tone:var(--cat-${(i % 8) + 1})">
    <span class="planet" title="${esc(amount[word](n))}"><i></i><bdi>${esc(baseName(name))}</bdi></span></div>`;
  return scene(t('Your galaxy'), `<div class="galaxy"><div class="sun"><bdi>${esc(page.title)}</bdi></div>${rings.join('')}${placed.map(orbit).join('')}</div>`);
}

/** When the commits are written, around a clock of 24 hours whose hand goes round. */
const hours = ({ hours: perHour }) => (perHour?.some(Boolean) ? scene(t('When commits are written'), `<div class="wall-clock">${dayClock(perHour, t('busiest hour'), new Date().getHours())}</div>`) : '');

/** Files to change with care. */
function hotspots({ hotspots: files }, page) {
  if (!files.length) return '';
  return scene(t('Handle with care'), `<ul class="wall-files">${files.map((f, i) => `<li style="--i:${i};--heat:${f.score}%"><b>${fmtNum(f.score)}</b><div><strong dir="ltr">${esc(baseName(f.path))}</strong><span class="muted">${esc(`${count(f.commits, 'commit')} · ${count(f.lines, 'line')} · ${count(f.authors, 'author')}`)}</span></div>
    ${f.owners?.[0] ? person(f.owners[0].login, page.people) : ''}${repoTag(f.repo)}</li>`).join('')}</ul>`);
}

/** The lines written, as books on shelves. */
function books({ written }) {
  const pages = Math.round(written / PAGE);
  const novels = Math.round(pages / NOVEL);
  if (!novels) return '';
  const spine = (i) => `<i style="--i:${i};--tone:var(--cat-${(i % 8) + 1});--tall:${72 + ((i * 37) % 28)}%;--wide:${(1.5 + ((i * 13) % 5) / 5).toFixed(1)}em"></i>`;
  return scene(t('Printed, this code would be…'), `<p class="wall-sum"><b>${esc(count(novels, 'novel'))}</b> <span class="muted">${esc(`${count(written, 'line')} · ${count(pages, 'page')}`)}</span></p>
    <div class="wall-books" aria-hidden="true">${Array.from({ length: Math.min(novels, MAX_BOOKS) }, (_, i) => spine(i)).join('')}</div>`);
}

/** A pause for the eyes: 20 seconds, the time of a scene. */
const breathe = () => scene(t('Rest your eyes'), `<div class="wall-breathe"><div><span>${esc(t('Breathe in'))}</span><span>${esc(t('Breathe out'))}</span></div><p class="muted">${esc(t('Look at something far away until the next scene.'))}</p></div>`);

/** Scenes in the order of the show: what to do first. */
export const SCENES = { today, reviews, days, race, issues, hours, pulls, record, galaxy, goals, hotspots, year, books, breathe };
