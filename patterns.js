/**
 * Extract the embedded ytInitialData JSON object from YouTube search HTML.
 * @param {string} html
 * @returns {object|null}
 */
function extractInitialData(html) {
  if (typeof html !== 'string' || !html) return null;

  const markerMatch = html.match(/(?:var\s+ytInitialData|window\["ytInitialData"\])\s*=\s*/);
  if (!markerMatch) return null;

  const jsonStart = html.indexOf('{', markerMatch.index + markerMatch[0].length);
  if (jsonStart === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = jsonStart; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(jsonStart, i + 1));
        } catch {
          return null;
        }
      }
    }
  }

  return null;
}

/**
 * Convert a YouTube duration label (e.g. "3:45" or "1:02:10") into seconds.
 * @param {string|undefined} text
 * @returns {number|null}
 */
function parseDuration(text) {
  if (typeof text !== 'string') return null;
  const trimmed = text.trim();
  if (!/^\d+(?::\d{1,2}){1,2}$/.test(trimmed)) return null;

  const parts = trimmed.split(':').map(Number);
  return parts.reduce((total, part) => total * 60 + part, 0);
}

/**
 * Parse video search results from YouTube search HTML, skipping ads and Shorts.
 * @param {string} html
 * @returns {Array<{ id: string, title: string, durationSec: number|null }>}
 */
function parseVideos(html) {
  const data = extractInitialData(html);
  const sections =
    data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents;

  if (!Array.isArray(sections)) return [];

  const seen = new Set();
  const videos = [];

  for (const section of sections) {
    const items = section?.itemSectionRenderer?.contents;
    if (!Array.isArray(items)) continue;

    for (const item of items) {
      const vr = item?.videoRenderer;
      if (!vr) continue;

      const id = vr.videoId;
      if (typeof id !== 'string' || id.length !== 11 || seen.has(id)) continue;

      const title =
        vr.title?.runs?.map((r) => r.text).join('') ||
        vr.title?.simpleText ||
        '';
      const durationSec = parseDuration(vr.lengthText?.simpleText);

      seen.add(id);
      videos.push({ id, title, durationSec });
    }
  }

  return videos;
}

/**
 * Parse deduplicated YouTube video IDs from search HTML.
 * @param {string} html
 * @returns {string[]}
 */
function parseVideoIds(html) {
  return parseVideos(html).map((video) => video.id);
}

module.exports = { parseVideos, parseVideoIds };
