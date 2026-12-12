/**
 * @file The YouTube channels of `settings.channels`, read during the build without any key: the identifier of a channel given by
 * its name, and its last videos with their date. The browser cannot read these pages; it follows the new videos live
 * (site/js/wall/videos/). YouTube may refuse: what the previous build found is kept then, and nothing fails.
 */

import { decodeEntities } from '../../site/js/shared/entities.js';
import { parseChannel } from '../../site/js/shared/link-lists.js';

/** Videos kept per channel: as many as YouTube lists. */
const MAX_VIDEOS = 15;
const TIMEOUT_MS = 20000;
const ID_RE = /^UC[\w-]{22}$/;

/**
 * Videos of a feed.
 * @param {string} xml - Atom feed of YouTube.
 * @returns {{id: string, title: string, channel: string, time: string}[]} Newest first; `time` is an ISO date.
 */
export function parseFeed(xml) {
  const one = (text, tag) => decodeEntities(new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(text)?.[1]);
  return xml.split('<entry>').slice(1, MAX_VIDEOS + 1)
    .map((entry) => ({ id: one(entry, 'yt:videoId'), title: one(entry, 'title'), channel: one(entry, 'name'), time: one(entry, 'published') }))
    .filter((v) => /^[\w-]{11}$/.test(v.id) && v.title && !Number.isNaN(Date.parse(v.time)));
}

/**
 * Identifier written in the page of a channel.
 * @param {string} html - Page.
 * @returns {string | null} Identifier, or null.
 */
export const channelIdIn = (html) => [/"externalId":"([^"]+)"/, /rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/([^"]+)"/].map((form) => form.exec(html)?.[1]).find((id) => ID_RE.test(id || '')) || null;

/**
 * Reads the channels.
 * @param {string[]} links - Links of the config.
 * @param {{saved?: object[], log?: (m: string) => void, fetchImpl?: typeof fetch}} [options] - What the previous build found, logger and test hook.
 * @returns {Promise<{url: string, id: string | null, name: string, videos: object[]}[]>} One entry per link, also when YouTube refuses
 *   (its `id` is null when it was never found).
 */
export async function readChannels(links, { saved = [], log = () => {}, fetchImpl = globalThis.fetch } = {}) {
  const read = async (url) => {
    const res = await fetchImpl(url, { headers: { 'Accept-Language': 'en' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`YouTube answered ${res.status}`);
    return res.text();
  };
  return Promise.all(links.map(async (link) => {
    const { id: given, handle, url } = parseChannel(link);
    const before = saved.find((c) => c.url === url);
    const channel = { url, id: given || before?.id || null, name: before?.name || handle || given, videos: before?.videos || [] };
    try {
      channel.id ||= channelIdIn(await read(url));
      if (!channel.id) throw new Error('its identifier was not found; its youtube.com/channel/UC… link works too');
      const feed = 'https://www.youtube.com/feeds/videos.xml';
      const videos = parseFeed(await read(`${feed}?playlist_id=UULF${channel.id.slice(2)}`) // the videos without the Shorts
        .catch(() => read(`${feed}?channel_id=${channel.id}`)));
      if (videos.length) Object.assign(channel, { videos, name: videos[0].channel || channel.name });
    } catch (err) {
      log(`YouTube channel ${url}: ${err.message}${before ? ' (kept what the previous build found)' : ''}`);
    }
    return channel;
  }));
}
