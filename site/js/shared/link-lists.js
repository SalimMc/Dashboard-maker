/**
 * @file The lists of links of the settings, for the second screen of a person: their buddies, their accounts on other sites and
 * the YouTube channels they follow. Links are typed by people and end up in URLs, so each form is checked strictly.
 * Shared between the browser and Node: standard JavaScript only.
 */

import { LOGIN_RE, parseTarget } from './targets.js';

/** Sites of the accounts: name, form of a link without its scheme (the first group is the identifier) and link of an identifier. */
export const PLATFORMS = Object.freeze({
  chess: { name: 'Chess.com', link: /^chess\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?member\/([\w-]{2,50})$/i, url: (id) => `https://www.chess.com/member/${id}` },
  lichess: { name: 'Lichess', link: /^lichess\.org\/@\/([\w-]{2,30})$/i, url: (id) => `https://lichess.org/@/${id}` },
  github: { name: 'GitHub', link: /^github\.com\/([A-Za-z0-9-]{1,39})$/i, url: (id) => `https://github.com/${id}` },
  gitlab: { name: 'GitLab', link: /^gitlab\.com\/(\w[\w.-]{0,254})$/i, url: (id) => `https://gitlab.com/${id}` },
  stackoverflow: { name: 'Stack Overflow', link: /^stackoverflow\.com\/users\/(\d{1,12})(?:\/[^/]*)?$/i, url: (id) => `https://stackoverflow.com/users/${id}` },
  discord: { name: 'Discord', link: /^(?:discord\.gg|discord\.com\/invite)\/([\w-]{2,60})$/i, url: (id) => `https://discord.gg/${id}` },
});

/**
 * Link without what does not matter: scheme, "www.", what follows "?" or "#", and the last slash.
 * @param {unknown} link - Link.
 * @returns {string} For example "gitlab.com/name".
 */
const bare = (link) => String(link ?? '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[?#].*$/, '').replace(/\/+$/, '');

/**
 * Account a link leads to.
 * @param {string} link - Link.
 * @returns {{platform: string, id: string, url: string} | null} Site (key of PLATFORMS), identifier and clean link; null when the
 *   site is not known.
 */
export function parseAccount(link) {
  const text = bare(link);
  for (const [platform, { link: form, url }] of Object.entries(PLATFORMS)) {
    const id = form.exec(text)?.[1];
    if (id && (platform !== 'github' || LOGIN_RE.test(id))) return { platform, id, url: url(id) };
  }
  return null;
}

/**
 * YouTube channel a link leads to.
 * @param {string} link - "youtube.com/@name", "youtube.com/channel/UC…" or "@name".
 * @returns {{id: string | null, handle: string | null, url: string} | null} Identifier or handle, and clean link.
 */
export function parseChannel(link) {
  let text = bare(link).replace(/^m\.youtube/i, 'youtube');
  try {
    text = decodeURIComponent(text);
  } catch {
    return null;
  }
  const id = /^youtube\.com\/channel\/(UC[\w-]{22})(?:\/\w*)?$/i.exec(text)?.[1];
  if (id) return { id, handle: null, url: `https://www.youtube.com/channel/${id}` };
  const handle = /^(?:youtube\.com\/)?@([\p{L}\p{N}._·-]{2,60})(?:\/\w*)?$/iu.exec(text)?.[1];
  return handle ? { id: null, handle, url: `https://www.youtube.com/@${handle}` } : null;
}

/** Login of a person or an organization of GitHub, "owner/name" of a repository, or null. */
const buddyOf = (link) => {
  const target = parseTarget(link);
  return target?.login ?? target?.repo ?? null;
};

/** Lists by settings key: most entries, and what is kept of a link (null when it is not one of the list). */
export const LINK_LISTS = Object.freeze({
  buddies: { max: 10, read: buddyOf },
  accounts: { max: 10, read: (link) => parseAccount(link)?.url ?? null },
  channels: { max: 10, read: (link) => parseChannel(link)?.url ?? null },
});

/**
 * Reads the links of a list.
 * @param {string} key - Key of LINK_LISTS.
 * @param {unknown[]} links - Links.
 * @returns {{values: string[], wrong: string[]}} What is kept, each one once, and the links that do not belong to the list.
 */
export function readLinks(key, links) {
  const found = links.map((link) => ({ link: String(link), value: LINK_LISTS[key].read(link) }));
  const values = found.map((f) => f.value).filter(Boolean);
  return {
    values: values.filter((value, i) => values.findIndex((v) => v.toLowerCase() === value.toLowerCase()) === i),
    wrong: found.filter((f) => !f.value).map((f) => f.link),
  };
}
