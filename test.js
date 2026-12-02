const assert = require('assert');
const { search, searchDetailed } = require('./index');
const { findVideos, findVideosDetailed } = require('./parser');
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
const singleQuoteVariantHtml = `<html><script>window['ytInitialData'] = ${JSON.stringify(mockInitialData)};</script></html>`;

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

  // 3. window["ytInitialData"] and window['ytInitialData'] assignment variants work
  assert.deepStrictEqual(parseVideoIds(windowVariantHtml), ['dQw4w9WgXcQ', 'abcDEF12345', 'liveVid1234']);
  assert.deepStrictEqual(parseVideoIds(singleQuoteVariantHtml), ['dQw4w9WgXcQ', 'abcDEF12345', 'liveVid1234']);

  // 3b. Duration runs, invalid duration rejection, and live/upcoming filtering
  const edgeCasesData = {
    contents: {
      twoColumnSearchResultsRenderer: {
        primaryContents: {
          sectionListRenderer: {
            contents: [
              {
                itemSectionRenderer: {
                  contents: [
                    {
                      videoRenderer: {
                        videoId: 'runsDur1234',
                        title: { simpleText: 'Runs Duration Track' },
                        lengthText: { runs: [{ text: '4' }, { text: ':15' }] }
                      }
                    },
                    {
                      videoRenderer: {
                        videoId: 'badDur12345',
                        title: { simpleText: 'Invalid Duration Track' },
                        lengthText: { simpleText: '3:99' }
                      }
                    },
                    {
                      videoRenderer: {
                        videoId: 'badgeLive12',
                        title: { simpleText: 'Live Badge Stream' },
                        badges: [{ metadataBadgeRenderer: { style: 'BADGE_STYLE_TYPE_LIVE_NOW' } }]
                      }
                    },
                    {
                      videoRenderer: {
                        videoId: 'overlayLiv1',
                        title: { simpleText: 'Live Overlay Stream' },
                        thumbnailOverlays: [{ thumbnailOverlayTimeStatusRenderer: { style: 'LIVE' } }]
                      }
                    },
                    {
                      videoRenderer: {
                        videoId: 'upcoming123',
                        title: { simpleText: 'Upcoming Premiere' },
                        upcomingEventData: { startTime: '1700000000' }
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
  const edgeCasesHtml = `<html><script>window['ytInitialData'] = ${JSON.stringify(edgeCasesData)};</script></html>`;
  assert.deepStrictEqual(parseVideos(edgeCasesHtml), [
    { id: 'runsDur1234', title: 'Runs Duration Track', durationSec: 255 },
    { id: 'badDur12345', title: 'Invalid Duration Track', durationSec: null }
  ]);

  // 4. Missing or malformed HTML falls back gracefully
  assert.deepStrictEqual(parseVideos(''), []);
  assert.deepStrictEqual(parseVideos('<html><body>No script</body></html>'), []);
  assert.deepStrictEqual(parseVideos('<script>var ytInitialData = {invalid json};</script>'), []);

  // 5. Empty or whitespace queries short-circuit cleanly
  assert.deepStrictEqual(await search(''), []);
  assert.deepStrictEqual(await search('   '), []);
  assert.deepStrictEqual(await searchDetailed(''), []);

  // 5b. Mocked fetchImpl verifies URL encoding, SOCS cookie, AbortSignal, and !res.ok handling
  let capturedUrl = null;
  let capturedInit = null;
  const mockFetch = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    return {
      ok: true,
      status: 200,
      text: async () => mockHtml
    };
  };

  const fetchedIds = await findVideos('  Daft Punk - One More Time  ', {
    fetchImpl: mockFetch,
    timeoutMs: 2500
  });
  assert.strictEqual(
    capturedUrl,
    'https://www.youtube.com/results?search_query=Daft%20Punk%20-%20One%20More%20Time&sp=EgIQAQ%253D%253D'
  );
  assert(capturedInit && capturedInit.headers, 'Expected headers passed to fetchImpl');
  assert(
    capturedInit.headers.Cookie.includes('SOCS=CAISEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg'),
    'Expected SOCS consent cookie'
  );
  assert(capturedInit.signal instanceof AbortSignal, 'Expected AbortSignal on fetchImpl');
  assert.deepStrictEqual(fetchedIds, ['dQw4w9WgXcQ', 'abcDEF12345', 'liveVid1234']);

  const fetchedDetailed = await findVideosDetailed('artist track', { fetchImpl: mockFetch });
  assert.deepStrictEqual(fetchedDetailed, [
    { id: 'dQw4w9WgXcQ', title: 'Artist - Track Name', durationSec: 225 },
    { id: 'abcDEF12345', title: 'Long Mix {Live}', durationSec: 3730 },
    { id: 'liveVid1234', title: '24/7 Radio', durationSec: null }
  ]);

  await assert.rejects(
    () =>
      findVideos('failing query', {
        fetchImpl: async () => ({ ok: false, status: 429, text: async () => '' })
      }),
    /YouTube search failed with status 429/
  );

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
