# cryptoCurrent

**Market intelligence, at a glance.** CryptoCurrent is a responsive crypto-market workspace with live prices, historical charts, USD/PKR conversion, shareable filters, and a browser-local paper-trading ledger.

## Run locally

Requirements: Python 3.10 or newer. The app uses only the Python standard library and does not require API keys, paid services, or a Node.js install.

```powershell
python src/server.py
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). To use another port, set `PORT` before starting the server:

```powershell
$env:PORT = "8080"
python src/server.py
```

## Deploy to Vercel

The root `app.py` exposes the same standard-library server as a WSGI application for Vercel's Python runtime. To deploy, import `Kamogelo-23/cryptoCurrent` from the Vercel dashboard and deploy from the `main` branch. No build command, environment variables, or third-party Python packages are required.

Vercel functions are serverless, so the in-memory API cache is temporary and may be separate between function instances. Browser-local paper trades remain stored in each visitor's browser.

## Features

- Live top-100 market snapshot from CoinGecko, with CoinPaprika as the no-key market fallback.
- Coin detail charts for 24 hours, 7 days, and 30 days from live provider history.
- USD/PKR display conversion from the ExchangeRate-API open endpoint.
- Search by name, symbol, or provider ID; filter by watchlist/gainers/losers; sort by market cap, price, 24-hour change, or volume.
- Search, filter, sort, display currency, and pinned watchlist are represented in URL parameters and reload as the same view. Example: `/?q=btc&filter=watchlist&sort=change24h&currency=PKR&watch=bitcoin,ethereum`.
- Paper buy/sell entries, average entry price, position weight, and live unrealized P&L, saved to browser `localStorage`. No account or real funds are involved.
- Server-side in-memory HTTP cache with revalidation, stale cache fallback, an offline browser snapshot, and visible rate-limit/offline notices.
- Dark and light themes, responsive layout, and reduced-motion support.

## Project layout

```text
src/
  app.js         Browser UI, URL state, charts, and local paper ledger
  favicon.svg    CryptoCurrent app icon
  index.html     Dashboard markup
  server.py      Standard-library HTTP server, API proxy, and cache
  styles.css     Responsive dark/light theme
tests/
  test_server.py API normalization, cache fallback, and input checks
```

## API endpoints

- `GET /api/markets` — normalized market snapshot; CoinGecko with CoinPaprika backup.
- `GET /api/fx` — current USD/PKR rate.
- `GET /api/history?coin=bitcoin&days=7&provider=CoinGecko` — live series; `days` accepts `1`, `7`, or `30`. CoinPaprika coin IDs and `provider=CoinPaprika` are also supported when the backup provider is active.
- `GET /api/health` — local server readiness.

The server refreshes market data after 60 seconds, FX after one hour, and history after two minutes. If an upstream API responds with HTTP 429 or a network error, the server serves its stale in-memory snapshot when available. The browser also saves the last successful market and FX payloads for a cold server/offline reload. The status banner reports when data is cached or unavailable.

## Verify

```powershell
python -m unittest discover -s tests -v
python -m compileall -q src tests
```

The tests verify cache revalidation/fallback, response normalization, and invalid chart requests. For an end-to-end rate-limit check, issue a valid API request through a network that is returning 429 (or briefly block the provider), then check that the cached response and warning are returned:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/markets
```

API availability and rate limits are controlled by the public providers. On a first launch with no network or cache, live data cannot be shown; the app displays an explicit unavailable message rather than inventing prices.

## Notes and limits

- Prices and conversion rates are informational and may be delayed or rate limited.
- The server cache is process-local; a server restart or a different Vercel function instance may not share it. Market and FX snapshots are additionally retained in the current browser.
- Paper-trading data is local to one browser profile and is not synced or backed up. Clearing browser storage removes it.
- Vercel deployment requires importing the GitHub repository into a Vercel account.

## Attribution

Market data: [CoinGecko](https://www.coingecko.com/en/api), with [CoinPaprika](https://api.coinpaprika.com/) fallback. Currency rates: [ExchangeRate-API open endpoint](https://open.er-api.com/). Fonts are served by Google Fonts when online; the interface has system-font fallbacks.
