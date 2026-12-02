const { parseVideos, parseVideoIds } = require('./patterns');

const REQUEST_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
  Cookie: 'CONSENT=YES+; SOCS=CAISEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg'
};

/**
 * Fetch raw YouTube search HTML for a non-empty query.
 * @param {string} query
 * @param {{ fetchImpl?: typeof globalThis.fetch, timeoutMs?: number }} [options]
 * @returns {Promise<string|null>}
 */
async function fetchSearchHtml(query, { fetchImpl = globalThis.fetch, timeoutMs = 10000 } = {}) {
  if (typeof query !== 'string' || !query.trim()) {
    return null;
  }

  const encoded = encodeURIComponent(query.trim());
  const url = `https://www.youtube.com/results?search_query=${encoded}&sp=EgIQAQ%253D%253D`;

  const res = await fetchImpl(url, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(timeoutMs)
  });

  if (!res.ok) {
    throw new Error(`YouTube search failed with status ${res.status}`);
  }

  return await res.text();
}

/**
 * Search YouTube and return matching video IDs.
 * @param {string} query
 * @param {{ fetchImpl?: typeof globalThis.fetch, timeoutMs?: number }} [options]
 * @returns {Promise<string[]>}
 */
async function findVideos(query, options = {}) {
  const html = await fetchSearchHtml(query, options);
  if (!html) return [];
  return parseVideoIds(html);
}

/**
 * Search YouTube and return structured video metadata.
 * @param {string} query
 * @param {{ fetchImpl?: typeof globalThis.fetch, timeoutMs?: number }} [options]
 * @returns {Promise<Array<{ id: string, title: string, durationSec: number|null }>>}
 */
async function findVideosDetailed(query, options = {}) {
  const html = await fetchSearchHtml(query, options);
  if (!html) return [];
  return parseVideos(html);
}

module.exports = { findVideos, findVideosDetailed };
