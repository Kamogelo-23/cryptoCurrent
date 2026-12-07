import unittest
from unittest.mock import patch

from src import server


class ServerTests(unittest.TestCase):
    def setUp(self):
        with server.cache_lock:
            server.cache.clear()

    def test_normalizes_market_snapshot(self):
        coins = server.normalized_coingecko_market(
            [{
                "id": "bitcoin",
                "name": "Bitcoin",
                "symbol": "btc",
                "market_cap_rank": 1,
                "current_price": 123.45,
                "price_change_percentage_24h": 2.5,
                "market_cap": 10,
                "total_volume": 20,
                "sparkline_in_7d": {"price": [120, 123]},
            }]
        )
        self.assertEqual(coins[0]["symbol"], "BTC")
        self.assertEqual(coins[0]["price"], 123.45)
        self.assertEqual(coins[0]["sparkline"], [120, 123])

    def test_cached_json_returns_fresh_response_without_refetching(self):
        with patch.object(server, "fetch_json", return_value={"rate": 280}) as fetch:
            first = server.cached_json("test", "https://example.test/data", 60)
            second = server.cached_json("test", "https://example.test/data", 60)
        self.assertEqual(first["data"], {"rate": 280})
        self.assertFalse(second["stale"])
        fetch.assert_called_once()

    def test_cached_json_serves_stale_response_after_provider_failure(self):
        with patch.object(server, "fetch_json", return_value={"items": [1]}):
            server.cached_json("test", "https://example.test/data", 0)
        with patch.object(server, "fetch_json", side_effect=server.UpstreamError("HTTP 429", 429)):
            result = server.cached_json("test", "https://example.test/data", 0)
        self.assertEqual(result["data"], {"items": [1]})
        self.assertTrue(result["stale"])
        self.assertIn("429", result["warning"])

    def test_rejects_bad_history_range_before_fetching(self):
        from urllib.parse import parse_qs

        with patch.object(server.AppHandler, "send_json") as send_json:
            handler = object.__new__(server.AppHandler)
            with self.assertRaises(server.UpstreamError) as error:
                handler.history(parse_qs("coin=bitcoin&days=90"))
        self.assertEqual(error.exception.status, 400)
        send_json.assert_not_called()


if __name__ == "__main__":
    unittest.main()
