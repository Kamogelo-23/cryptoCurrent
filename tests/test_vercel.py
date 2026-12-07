import unittest

from app import app


class VercelAppTests(unittest.TestCase):
    def request(self, path, method="GET"):
        response = {}

        def start_response(status, headers):
            response["status"] = status
            response["headers"] = dict(headers)

        body = b"".join(
            app(
                {
                    "PATH_INFO": path,
                    "QUERY_STRING": "",
                    "REQUEST_METHOD": method,
                },
                start_response,
            )
        )
        return response, body

    def test_serves_dashboard_at_root(self):
        response, body = self.request("/")
        self.assertEqual(response["status"], "200 OK")
        self.assertIn(b"CryptoCurrent", body)
        self.assertEqual(response["headers"]["Content-Type"], "text/html; charset=utf-8")

    def test_serves_health_endpoint(self):
        response, body = self.request("/api/health")
        self.assertEqual(response["status"], "200 OK")
        self.assertEqual(body, b'{"status":"ok"}')

    def test_rejects_non_get_requests(self):
        response, body = self.request("/api/health", "POST")
        self.assertEqual(response["status"], "405 Method Not Allowed")
        self.assertEqual(body, b"Method not allowed")


if __name__ == "__main__":
    unittest.main()
