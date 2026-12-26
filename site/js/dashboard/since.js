/**
 * @file Strip above the sections: what happened on GitHub since the data was built ("5 commits · 1 pull request"), and the
 * list when it is opened. What happens while the page is open is also announced in a corner (js/wall/news.js). The numbers of
 * the sections stay those of data.json: only a build can count them again.
 */

import { $, esc } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { wallRepos } from '../wall/facts.js';
import { newsOf } from '../wall/event-view.js';
import { eventRow } from '../wall/feed.js';
import { commitEvents, itemEvents, personSearches, readGitHub, searches } from '../wall/github.js';
import { createNews, newsAmong } from '../wall/news.js';
import { ownerOf } from '../wall/owner-facts.js';

const PERIOD = 60000;
/** Most results read for each search: the most GitHub gives at once. */
const MAX = 100;
/** Rows of the list. */
const ROWS = 12;

/**
 * What happened since a date.
 * @param {{kind: 'items'|'commits', data: object}[]} answers - Answers of the searches (js/wall/github.js); they can hold the same things.
 * @param {string} since - ISO date.
 * @returns {{commits: number, pulls: number, issues: number, events: object[]}} Commits, pull requests and issues touched, and the
 *   events, newest first.
 */
export function eventsSince(answers, since) {
  const of = (kind) => answers.filter((a) => a.kind === kind).map((a) => a.data);
  const after = (events) => [...new Map(events.map((e) => [e.id, e])).values()].filter((e) => Date.parse(e.time) > Date.parse(since));
  const touched = after(of('items').flatMap((data) => itemEvents(data.items)));
  const made = after(of('commits').flatMap((data) => commitEvents(data.items)));
  const pulls = touched.filter((e) => e.pull).length;
  return {
    commits: Math.max(made.length, ...of('commits').map((data) => data.total_count).filter((n) => n > MAX)), // beyond a page, merge commits are counted too
    pulls,
    issues: touched.length - pulls,
    events: [...touched, ...made].sort((a, b) => Date.parse(b.time) - Date.parse(a.time)),
  };
}

/**
 * Follows GitHub for the strip: every minute while the page can be seen.
 * @param {HTMLDetailsElement} box - Strip: a <summary> and an <ol>.
 * @param {HTMLElement} corner - Where what has just happened is announced.
 * @returns {(data: object | null, page?: object, options?: {quiet?: boolean}) => void} Shows the strip for this data.json and this page context,
 *   in the current language, or only announces when `quiet`; null hides it and stops the requests.
 */
export function watchSince(box, corner) {
  const started = Date.now();
  const announce = createNews(corner);
  let data = null;
  let page;
  let silent = false;
  let answers = new Map(); // of the searches, by path, for the data built at `version`
  let version;
  let readAt = 0;
  let until = 0; // when GitHub refuses

  const draw = () => {
    const { commits, pulls, issues, events } = data ? eventsSince([...answers.values()], version) : { events: [] };
    const news = newsAmong(events, started);
    if (news) announce(newsOf(news, page));
    box.hidden = silent || !events.length;
    if (box.hidden) return;
    const counts = [commits && count(commits, 'commit'), pulls && count(pulls, 'pull request'), issues && count(issues, 'issue')].filter(Boolean);
    $('summary', box).innerHTML = `<span class="live-dot"></span><span class="muted">${esc(t('Since this update'))}</span> <b>${counts.map(esc).join(' · ')}</b>`;
    $('ol', box).innerHTML = events.slice(0, ROWS).map((e) => eventRow(e, page)).join('');
  };
  const read = async () => {
    if (!data || document.hidden || Date.now() < Math.max(readAt + PERIOD, until)) return;
    readAt = Date.now();
    const asked = version;
    const login = ownerOf(data);
    const from = { commits: asked, items: asked, max: MAX };
    for (const { kind, path } of [...searches(wallRepos(data), { ...from, login }), ...(login ? personSearches(login, from) : [])]) {
      const answer = await readGitHub(path);
      if (version !== asked) return; // newer data arrived
      if (answer.data) answers.set(path, { kind, data: answer.data });
      if (answer.until) {
        until = answer.until;
        break;
      }
    }
    draw();
  };
  setInterval(read, PERIOD / 4);
  document.addEventListener('visibilitychange', read);

  return (next, context, { quiet = false } = {}) => {
    if (next && next.generatedAt !== version) {
      version = next.generatedAt;
      answers = new Map();
      readAt = 0;
    }
    data = next;
    page = context;
    silent = quiet;
    draw();
    read();
  };
}
