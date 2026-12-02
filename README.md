# `@regi_lpf/s2y-query`

Lightweight, zero-dependency YouTube search scraper for Node.js `>=18` that extracts video IDs and durations from YouTube `ytInitialData` without a YouTube Data API key or `search.list` quota cost.

## Installation

```bash
npm install @regi_lpf/s2y-query
```

## API Reference

- **`search(query, options?)`** → `Promise<string[]>`
  Returns matching YouTube video ID strings, or `[]` for empty or non-string queries.
- **`searchDetailed(query, options?)`** → `Promise<Array<{ id: string, title: string, durationSec: number | null }>>`
  Returns structured video metadata (`durationSec` is `null` for livestreams or unavailable lengths), or `[]` for empty or non-string queries.
- **`options`**: `{ fetchImpl?: typeof globalThis.fetch, timeoutMs?: number }`
  Defaults to `globalThis.fetch` and a `10000` ms `AbortSignal.timeout`. Supports custom `fetchImpl` injection for deterministic offline tests.
- **Errors**: Non-2xx HTTP responses throw `Error('YouTube search failed with status <status>')`.

```js
// CommonJS (ESM consumers can use: import * as s2yQuery from '@regi_lpf/s2y-query')
const { search, searchDetailed } = require('@regi_lpf/s2y-query');

const ids = await search('lofi hip hop');
const videos = await searchDetailed('lofi hip hop');
// -> [{ id: '...', title: '...', durationSec: 215 }, ...]
```

## Module Layout

- `patterns.js`: Pure `ytInitialData` JSON extraction, video renderer parsing, and duration string conversion.
- `parser.js`: HTTP search fetcher using the YouTube video filter (`sp=EgIQAQ%3D%3D`) and consent cookies (`CONSENT`, `SOCS`).
- `index.js`: Public exports (`search`, `searchDetailed`).

## Engineering Trade-Offs & Scope

- **YouTube Quota Savings:** Official YouTube Data API `search.list` calls cost `100` quota units each, whereas `playlistItems.insert` costs `50` units. Scraping search cuts per-track quota usage from `150` units to `50` units, tripling daily migration throughput under Google's default `10,000`-unit/day limit.
- **SSR Coupling:** Parsing YouTube search HTML couples extraction to YouTube's `ytInitialData` page structure; regressions are guarded via offline HTML fixture tests (`npm test`) and an opt-in live check (`LIVE_TEST=1 npm test`).

## Verification

Run syntax checks and offline unit tests:

```bash
npm run check
npm test
```

Optionally run a live check against YouTube:

```bash
LIVE_TEST=1 npm test
```

© Reginaldo Filho ([@regi-lpf](https://github.com/regi-lpf)) · MIT License
