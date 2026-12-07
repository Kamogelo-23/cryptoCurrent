from __future__ import annotations

import json
import re
import threading
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlparse
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parent
PORT = int(__import__("os").environ.get("PORT", "8000"))
CACHE_TTL_SECONDS = 60
COINGECKO_BASE = "https://api.coingecko.com/api/v3"
COINPAPRIKA_BASE = "https://api.coinpaprika.com/v1"
cache: dict[str, dict[str, object]] = {}
cache_lock = threading.Lock()


class UpstreamError(Exception):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


def fetch_json(url: str) -> object:
    request = Request(url, headers={"User-Agent": "CryptoCurrent/1.0", "Accept": "application/json"})
    try:
        with urlopen(request, timeout=12) as response:
            if response.status >= 400:
                raise UpstreamError(f"Market provider returned HTTP {response.status}.", response.status)
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        raise UpstreamError(
            "Provider rate limit reached (HTTP 429)." if error.code == 429 else f"Provider returned HTTP {error.code}.",
            error.code,
        ) from error
    except (URLError, TimeoutError, json.JSONDecodeError) as error:
        raise UpstreamError(f"Market provider unavailable: {error}") from error


def cached_json(key: str, url: str, ttl: int = CACHE_TTL_SECONDS) -> dict[str, object]:
    now = time.time()
    with cache_lock:
        entry = cache.get(key)
        if entry and now - float(entry["saved_at"]) < ttl:
            return {"data": entry["data"], "stale": False, "updated_at": entry["updated_at"]}

    try:
        payload = fetch_json(url)
    except UpstreamError as error:
        with cache_lock:
            entry = cache.get(key)
        if entry:
            return {
                "data": entry["data"],
                "stale": True,
                "updated_at": entry["updated_at"],
                "warning": str(error),
            }
        raise

    updated_at = datetime.now(timezone.utc).isoformat()
    with cache_lock:
        cache[key] = {"data": payload, "saved_at": now, "updated_at": updated_at}
    return {"data": payload, "stale": False, "updated_at": updated_at}


def normalized_coingecko_market(items: list[dict[str, object]]) -> list[dict[str, object]]:
    return [
        {
            "id": item.get("id"),
            "name": item.get("name"),
            "symbol": str(item.get("symbol", "")).upper(),
            "image": item.get("image"),
            "rank": item.get("market_cap_rank"),
            "price": item.get("current_price"),
            "change24h": item.get("price_change_percentage_24h"),
            "marketCap": item.get("market_cap"),
            "volume": item.get("total_volume"),
            "sparkline": item.get("sparkline_in_7d", {}).get("price", []),
            "provider": "CoinGecko",
        }
        for item in items
    ]


def normalized_paprika_market(items: list[dict[str, object]]) -> list[dict[str, object]]:
    result = []
    for item in items:
        quote = item.get("quotes", {}).get("USD", {})
        result.append(
            {
                "id": item.get("id"),
                "name": item.get("name"),
                "symbol": str(item.get("symbol", "")).upper(),
                "image": None,
                "rank": item.get("rank"),
                "price": quote.get("price"),
                "change24h": quote.get("percent_change_24h"),
                "marketCap": quote.get("market_cap"),
                "volume": quote.get("volume_24h"),
                "sparkline": [],
                "provider": "CoinPaprika",
            }
        )
    return result


class AppHandler(BaseHTTPRequestHandler):
    server_version = "CryptoCurrent/1.0"

    def log_message(self, format: str, *args: object) -> None:
        print(f"{self.address_string()} - {format % args}")

    def send_json(self, status: int, payload: object) -> None:
        body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        try:
            if parsed.path == "/api/markets":
                self.markets()
            elif parsed.path == "/api/fx":
                self.fx()
            elif parsed.path == "/api/history":
                self.history(parse_qs(parsed.query))
            elif parsed.path == "/api/health":
                self.send_json(200, {"status": "ok"})
            else:
                self.serve_file(parsed.path)
        except UpstreamError as error:
            self.send_json(error.status, {"error": str(error)})
        except (BrokenPipeError, ConnectionResetError):
            return

    def markets(self) -> None:
        gecko_url = (
            f"{COINGECKO_BASE}/coins/markets?vs_currency=usd&order=market_cap_desc"
            "&per_page=100&page=1&sparkline=true&price_change_percentage=24h%2C7d"
        )
        try:
            result = cached_json("markets:coingecko", gecko_url, 60)
            provider = "CoinGecko"
            coins = normalized_coingecko_market(result["data"])
        except UpstreamError as primary_error:
            try:
                result = cached_json(
                    "markets:paprika",
                    f"{COINPAPRIKA_BASE}/tickers?quotes=USD",
                    300,
                )
                provider = "CoinPaprika"
                coins = normalized_paprika_market(result["data"])
                result["warning"] = (
                    f"{primary_error} Showing CoinPaprika backup data."
                    if not result["stale"]
                    else f"{primary_error} {result.get('warning', 'Showing stale CoinPaprika data.')}"
                )
            except UpstreamError as backup_error:
                raise UpstreamError(f"{primary_error} Backup provider failed: {backup_error}") from backup_error
        self.send_json(
            200,
            {
                "coins": coins,
                "provider": provider,
                "stale": result["stale"],
                "updatedAt": result["updated_at"],
                "warning": result.get("warning"),
            },
        )

    def fx(self) -> None:
        result = cached_json("fx:usd-pkr", "https://open.er-api.com/v6/latest/USD", 3600)
        rates = result["data"].get("rates", {})
        rate = rates.get("PKR")
        if not isinstance(rate, (int, float)):
            raise UpstreamError("USD/PKR rate is missing from the exchange-rate response.")
        self.send_json(
            200,
            {
                "rate": rate,
                "provider": "ExchangeRate-API",
                "stale": result["stale"],
                "updatedAt": result["updated_at"],
                "warning": result.get("warning"),
            },
        )

    def history(self, query: dict[str, list[str]]) -> None:
        coin_id = query.get("coin", [""])[0]
        days = query.get("days", ["7"])[0]
        provider = query.get("provider", ["CoinGecko"])[0]
        if not re.fullmatch(r"[a-zA-Z0-9_-]{1,80}", coin_id) or days not in {"1", "7", "30"}:
            raise UpstreamError("A valid coin and chart range (1, 7, or 30 days) are required.", 400)
        if provider == "CoinPaprika":
            from datetime import timedelta

            end = datetime.now(timezone.utc)
            start = end - timedelta(days=int(days))
            start_date = start.strftime("%Y-%m-%d")
            end_date = end.strftime("%Y-%m-%d")
            key = f"history:paprika:{coin_id}:{days}"
            result = cached_json(
                key,
                f"{COINPAPRIKA_BASE}/coins/{coin_id}/ohlcv/historical?start={start_date}&end={end_date}&interval=1h",
                120,
            )
            points = [
                [int(datetime.fromisoformat(str(row["time_close"]).replace("Z", "+00:00")).timestamp() * 1000), row["close"]]
                for row in result["data"]
                if row.get("time_close") and row.get("close") is not None
            ]
        elif provider == "CoinGecko":
            key = f"history:{coin_id}:{days}"
            result = cached_json(
                key,
                f"{COINGECKO_BASE}/coins/{coin_id}/market_chart?vs_currency=usd&days={days}",
                120,
            )
            points = result["data"].get("prices", [])
        else:
            raise UpstreamError("Unsupported chart data provider.", 400)
        self.send_json(
            200,
            {
                "prices": points,
                "stale": result["stale"],
                "updatedAt": result["updated_at"],
                "warning": result.get("warning"),
            },
        )

    def serve_file(self, path: str) -> None:
        relative = "index.html" if path in {"/", ""} else path.lstrip("/")
        requested = (ROOT / relative).resolve()
        if ROOT not in requested.parents or not requested.is_file():
            self.send_error(404)
            return
        content_type = "text/html; charset=utf-8" if requested.suffix == ".html" else (
            "text/css; charset=utf-8" if requested.suffix == ".css" else
            "application/javascript; charset=utf-8" if requested.suffix == ".js" else
            "application/octet-stream"
        )
        body = requested.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    print(f"CryptoCurrent is running at http://127.0.0.1:{PORT}")
    ThreadingHTTPServer(("127.0.0.1", PORT), AppHandler).serve_forever()
