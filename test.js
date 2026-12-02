const assert = require('assert');
const { search, searchDetailed } = require('./index');
const { parseVideos, parseVideoIds } = require('./patterns');

const mockInitialData = {
  contents: {
    twoColumnSearchResultsRenderer: {
      primaryContents: {
        sectionListRenderer: {
          contents: [
            {
              itemSectionRenderer: {
                contents: [
                  { adSlotRenderer: { videoId: 'adVideo1234' } },
                  { reelShelfRenderer: { items: [{ videoId: 'shortVid123' }] } },
                  {
                    videoRenderer: {
                      videoId: 'dQw4w9WgXcQ',
                      title: { runs: [{ text: 'Artist - ' }, { text: 'Track Name' }] },
                      lengthText: { simpleText: '3:45' }
                    }
                  },
                  {
                    videoRenderer: {
                      videoId: 'dQw4w9WgXcQ',
                      title: { runs: [{ text: 'Duplicate Track' }] },
                      lengthText: { simpleText: '3:45' }
                    }
                  },
                  {
                    videoRenderer: {
                      videoId: 'abcDEF12345',
                      title: { simpleText: 'Long Mix {Live}' },
                      lengthText: { simpleText: '1:02:10' }
                    }
                  },
                  {
                    videoRenderer: {
                      videoId: 'liveVid1234',
                      title: { runs: [{ text: '24/7 Radio' }] }
                    }
                  },
                  {
                    videoRenderer: {
                      videoId: 'shortId',
                      title: { simpleText: 'Invalid ID' }
                    }
                  }
                ]
              }
            }
          ]
        }
      }
    }
  }
};

const mockHtml = `<html><script>var ytInitialData = ${JSON.stringify(mockInitialData)};</script></html>`;
const windowVariantHtml = `<html><script>window["ytInitialData"] = ${JSON.stringify(mockInitialData)};</script></html>`;

(async () => {
  // 1. Structured parsing skips ads, Shorts, duplicates, and invalid IDs
  const detailed = parseVideos(mockHtml);
  assert.deepStrictEqual(detailed, [
    { id: 'dQw4w9WgXcQ', title: 'Artist - Track Name', durationSec: 225 },
    { id: 'abcDEF12345', title: 'Long Mix {Live}', durationSec: 3730 },
    { id: 'liveVid1234', title: '24/7 Radio', durationSec: null }
  ]);

  // 2. parseVideoIds returns deduplicated 11-char IDs in order
  const ids = parseVideoIds(mockHtml);
  assert.deepStrictEqual(ids, ['dQw4w9WgXcQ', 'abcDEF12345', 'liveVid1234']);

  // 3. window["ytInitialData"] assignment variant works
  assert.deepStrictEqual(parseVideoIds(windowVariantHtml), ['dQw4w9WgXcQ', 'abcDEF12345', 'liveVid1234']);

  // 4. Missing or malformed HTML falls back gracefully
  assert.deepStrictEqual(parseVideos(''), []);
  assert.deepStrictEqual(parseVideos('<html><body>No script</body></html>'), []);
  assert.deepStrictEqual(parseVideos('<script>var ytInitialData = {invalid json};</script>'), []);

  // 5. Empty or whitespace queries short-circuit cleanly
  assert.deepStrictEqual(await search(''), []);
  assert.deepStrictEqual(await search('   '), []);
  assert.deepStrictEqual(await searchDetailed(''), []);

  // 6. Optional live network check
  if (process.env.LIVE_TEST === '1') {
    const liveIds = await search('lofi hip hop');
    assert(Array.isArray(liveIds) && liveIds.length > 0, 'Expected live search results');
    assert(liveIds.every((id) => typeof id === 'string' && id.length === 11));

    const liveDetailed = await searchDetailed('lofi hip hop');
    assert(Array.isArray(liveDetailed) && liveDetailed.length > 0, 'Expected live detailed results');
    assert(typeof liveDetailed[0].title === 'string' && liveDetailed[0].title.length > 0);
  }

  console.log('All s2y-query tests passed.');
})();
