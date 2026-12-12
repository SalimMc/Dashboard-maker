/**
 * @file Announcements of the second screen: what has just happened, in large over everything, one after the other.
 */

import { $, esc } from '../core/format.js';
import { burst } from '../core/motion.js';

/** Length of one; also in css/wall.css. */
const NEWS_MS = 7000;
/** Announcements that wait: when a lot happened at once, the first ones are enough. */
const MAX_WAITING = 5;

/**
 * Prepares the announcements of a page.
 * @param {HTMLElement} wall - Page.
 * @param {AbortSignal} signal - Ends them.
 * @returns {(news: {icon: string, label: string, title: string, symbols?: string[], by?: string, picture?: string}) => void} Announces
 *   something: mark, what it is, title (plain texts), what is thrown around the mark, who did it (HTML) and a picture (URL).
 */
export function createNews(wall, signal) {
  const el = $('.wall-news', wall);
  const waiting = [];
  let timer = null;
  const next = () => {
    const news = waiting.shift();
    timer = news ? setTimeout(next, NEWS_MS) : null;
    if (!news) {
      el.replaceChildren();
      return;
    }
    const { icon, label, title, symbols, by = '', picture } = news;
    el.innerHTML = `<div class="card">${picture ? `<img class="news-picture" src="${esc(picture)}" alt="">` : ''}<span class="wall-icon">${icon}</span><div><b>${esc(label)}</b><h2><bdi>${esc(title)}</bdi></h2>${by}</div></div>`;
    if (symbols) burst($('.wall-icon', el), symbols, 22);
  };
  signal.addEventListener('abort', () => clearTimeout(timer));
  return (news) => {
    if (signal.aborted || waiting.length >= MAX_WAITING) return;
    waiting.push(news);
    if (!timer) next();
  };
}
