from __future__ import annotations

from io import BytesIO
from http import HTTPStatus
from typing import Callable

from src.server import AppHandler


class VercelHandler(AppHandler):
    def __init__(self, path: str):
        self.path = path
        self.wfile = BytesIO()
        self.status = HTTPStatus.OK
        self.response_headers: list[tuple[str, str]] = []

    def send_response(self, code: int, message: str | None = None) -> None:
        self.status = HTTPStatus(code)

    def send_header(self, keyword: str, value: str) -> None:
        self.response_headers.append((keyword, value))

    def end_headers(self) -> None:
        pass


def app(environ: dict, start_response: Callable) -> list[bytes]:
    if environ.get("REQUEST_METHOD", "GET") != "GET":
        body = b"Method not allowed"
        start_response(
            "405 Method Not Allowed",
            [("Content-Type", "text/plain; charset=utf-8"), ("Content-Length", str(len(body)))],
        )
        return [body]

    path = environ.get("PATH_INFO", "/")
    query = environ.get("QUERY_STRING", "")
    if query:
        path = f"{path}?{query}"

    handler = VercelHandler(path)
    handler.do_GET()
    start_response(
        f"{handler.status.value} {handler.status.phrase}",
        handler.response_headers,
    )
    return [handler.wfile.getvalue()]
