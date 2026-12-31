from __future__ import annotations

from contextlib import suppress
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SITE = Path(__file__).parent / "site"
PORT = 8700


class Server(ThreadingHTTPServer):
    # Browsers ask for all 40 files at once. By default, only 5 can wait and the rest get dropped.
    request_queue_size = 128


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache")  # so reloading always shows the latest files
        super().end_headers()


def main() -> None:
    server = Server(("127.0.0.1", PORT), partial(Handler, directory=SITE))
    print(f"Planet Finder is at http://localhost:{PORT}. Press Ctrl+C to stop.")
    with suppress(KeyboardInterrupt):
        server.serve_forever()


if __name__ == "__main__":
    main()
