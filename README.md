# s2y-query

Lightweight YouTube search scraper for the S2Y project (an alternative to YouTube Data API v3 `search.list`).

## Usage

```js
const { search, searchDetailed } = require('@regi_lpf/s2y-query');

// Returns an array of video ID strings
const ids = await search('lofi hip hop');

// Returns structured results: [{ id, title, durationSec }]
const videos = await searchDetailed('lofi hip hop');
```

## Testing

Run the offline unit test suite:

```bash
npm test
```

To also run a live YouTube search check:

```bash
LIVE_TEST=1 npm test
```
