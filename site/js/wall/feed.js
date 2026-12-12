/**
 * @file Live part of the second screen: the feed of what happens in the repositories, the announcement of what is new,
 * and the state of the checks. It starts with the commits of data.json, then reads GitHub every minute (github.js).
 */

import { $, ago, baseName, esc } from '../core/format.js';
import { later, t } from '../core/i18n.js';
import { commitUrl, itemUrl } from '../core/links.js';
import { burst } from '../core/motion.js';
import { nameOf, person } from '../core/ui.js';
import { commitEvents, itemEvents, itemKey, mergeFeed, mergeOpen, nextReads, openItems, readGitHub, runState } from './github.js';

const MINUTE = 60000;
const NEWS_MS = 7000;
/** Per kind of event: mark, text (for an issue, then for a pull request when it differs), and what is thrown around its announcement. */
const KINDS = {
  merged: ['🚀', [later('Pull request merged')], ['🎉', '✨', '🚀']],
  closed: ['✅', [later('Issue closed'), later('Pull request closed')], ['✅', '✨']],
  opened: ['💡', [later('New issue'), later('New pull request')], ['💡']],
  updated: ['💬', [later('New activity')]],
  commit: ['🔨', [later('New commit')]],
  review: ['👀', [later('Your review is requested')], ['👀', '✨']],
};
const CHECKS = { ok: later('Checks passed'), bad: later('Checks failed'), pending: later('Checks running') };

/**
 * Person of an event: known by the dashboard, or with the picture GitHub gave.
 * @param {object} event - Event.
 * @param {object} page - Page context.
 * @returns {Record<string, object>} People, for the helpers of ui.js.
 */
const peopleOf = ({ login, avatar }, page) => (page.people[login] ? page.people : { [login]: { name: login, avatar } });

/**
 * What an event is.
 * @param {object} event - Event.
 * @returns {string} Plain text.
 */
const textOf = ({ kind, pull }) => {
  const [issue, pullRequest = issue] = KINDS[kind][1];
  return t(pull ? pullRequest : issue);
};

/**
 * Row of the feed.
 * @param {object} event - Event.
 * @param {object} page - Page context.
 * @param {Set<string>} [fresh] - Events that have just arrived.
 * @returns {string} HTML.
 */
export function eventRow(event, page, fresh) {
  const [mark] = KINDS[event.kind];
  const href = event.kind === 'commit' ? commitUrl(page, event) : itemUrl(page, event);
  return `<li${fresh?.has(event.id) ? ' class="fresh"' : ''}><span class="feed-mark" title="${esc(textOf(event))}">${mark}</span><div><a class="item" dir="auto" href="${esc(href)}" target="_blank" rel="noopener">${esc(event.title)}</a>
    <span class="muted small"><bdi>${esc(nameOf(event.login, peopleOf(event, page)))}</bdi>${event.repo ? ` · <bdi>${esc(baseName(event.repo))}</bdi>` : ''} · ${esc(ago(event.time))}</span></div></li>`;
}

/**
 * Follows the repositories until the page closes.
 * @param {HTMLElement} wall - Page.
 * @param {{repos: string[], facts: object, page: object, since: string, signal: AbortSignal, onChange: (scenes: string[]) => void}} options - Repositories followed,
 *   facts whose count of today goes up with each new commit, page context, date of data.json, what ends it, and what to do when the facts of these scenes changed.
 * @returns {void}
 */
export function followGitHub(wall, { repos, facts, page, since, signal, onChange }) {
  let feed = facts.commits.map((c) => ({ id: c.sha, kind: 'commit', repo: c.repo, sha: c.sha, title: c.subject, login: c.login || page.target.login, time: new Date(c.time * 1000).toISOString() }));
  const seen = new Set(feed.map((e) => e.id));
  const started = Date.now();
  const until = { search: 0, core: 0 }; // when GitHub refuses, per limit
  let checks = null;
  let newsTimer;

  const draw = (fresh = []) => {
    const ids = new Set(fresh.map((e) => e.id));
    $('.wall-feed ol', wall).innerHTML = feed.map((e) => eventRow(e, page, ids)).join('') || `<li class="muted">${esc(t('Nothing yet.'))}</li>`;
  };
  const announce = (event) => {
    const [mark, , symbols] = KINDS[event.kind];
    const news = $('.wall-news', wall);
    news.innerHTML = `<div class="card"><span class="wall-icon">${mark}</span><div><b>${esc(textOf(event))}</b><h2><bdi>${esc(event.title)}</bdi></h2>${person(event.login, peopleOf(event, page))}</div></div>`;
    if (symbols) burst($('.wall-icon', news), symbols, 22);
    clearTimeout(newsTimer);
    newsTimer = setTimeout(() => news.replaceChildren(), NEWS_MS);
  };
  const receive = (events) => {
    const merged = mergeFeed(feed, events.filter((e) => e.time), seen);
    feed = merged.feed;
    const isNew = (e) => Date.parse(e.time) > started - MINUTE; // what happened before the page opened is not news
    const today = new Date().toISOString().slice(0, 10);
    const mine = (e) => !facts.me || e.login === facts.me.login;
    const more = merged.fresh.filter((e) => e.kind === 'commit' && e.time > since && e.time.startsWith(today) && mine(e)).length;
    if (more && facts.today?.word === 'commit') {
      facts.today.n += more;
      onChange(['today', 'days']);
    }
    draw(merged.fresh.filter(isNew));
    const news = merged.fresh.find((e) => isNew(e) && e.kind !== 'updated');
    if (news) announce(news);
  };
  let asked = null; // reviews known from GitHub
  const showReviews = (found) => {
    const news = asked && found.find((c) => !asked.has(itemKey(c)));
    const { items, changed } = mergeOpen(facts.waiting, found, repos);
    asked = new Set(found.map(itemKey));
    facts.waiting = items;
    if (changed) onChange(['reviews']);
    if (news) announce({ ...news, kind: 'review' });
  };
  const showIssues = (found) => {
    const { items, changed } = mergeOpen(facts.me.issues, found, repos);
    facts.me.issues = items;
    if (changed) onChange(['issues']);
  };
  const showChecks = (run) => {
    const link = $('.wall-ci', wall);
    if (!run) return;
    Object.assign(link, { hidden: false, href: run.url, textContent: `${t(CHECKS[run.state])} · ${run.branch}`, title: run.name });
    wall.dataset.checks = run.state;
    if (checks === 'pending' && run.state === 'ok') burst(link, ['✅', '✨'], 10);
    checks = run.state;
  };
  const use = {
    items: (data) => receive(itemEvents(data.items)), commits: (data) => receive(commitEvents(data.items)), runs: (data) => showChecks(runState(data)),
    reviews: (data) => showReviews(openItems(data.items)), issues: (data) => showIssues(openItems(data.items)),
  };

  let minute = 0;
  const read = async () => {
    if (document.hidden) return;
    const reads = nextReads(minute++, repos, since.slice(0, 10), facts.me?.login);
    for (const { kind, limit, path } of reads) {
      if (Date.now() < until[limit]) continue;
      const answer = await readGitHub(path);
      if (signal.aborted) return;
      if (answer.data) use[kind](answer.data);
      if (answer.until) until[limit] = answer.until;
      $('.live-dot', wall).classList.toggle('off', !answer.data);
    }
    draw(); // the ages go on
  };
  draw();
  read();
  const timer = setInterval(read, MINUTE);
  document.addEventListener('visibilitychange', () => minute || read(), { signal }); // opened in a tab nobody looked at yet
  signal.addEventListener('abort', () => [timer, newsTimer].forEach(clearInterval));
}
