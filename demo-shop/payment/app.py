"""Payment service for the FailureLens demo (Person 1).

A deliberately tiny HTTP service with one business endpoint:

    POST /pay      -> 200 {"status": "paid", "payment_id": "...", "amount": ...}
    GET  /health   -> 200 {"service": "payment", "status": "ok"}

It uses only the Python standard library, so it runs anywhere Python 3.10+ runs and
needs no dependency install inside Person 4's container.

What this service does NOT do (other owners):
  * It never sleeps or injects delays. Slowing Payment down is a fault that Person 4
    adds on the network path (Toxiproxy), so the service code stays honest.
  * It does not store payments. It only answers so Checkout has something to call.

Run:  python payment/app.py            (listens on PAYMENT_PORT, default 8002)
"""

from __future__ import annotations

import json
import os
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SERVICE_NAME = "payment"
DEFAULT_PORT = 8002


class PaymentHandler(BaseHTTPRequestHandler):
    """Handles /pay and /health. Anything else is 404."""

    server_version = "FailureLensPayment/1.0"

    # --- helpers ---------------------------------------------------------------
    def _send_json(self, status: int, body: dict) -> None:
        data = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _read_json(self) -> dict | None:
        """Returns the parsed JSON body, {} for an empty body, or None if it is not valid JSON."""
        length = int(self.headers.get("Content-Length") or 0)
        if length == 0:
            return {}
        try:
            parsed = json.loads(self.rfile.read(length))
        except (ValueError, UnicodeDecodeError):
            return None
        return parsed if isinstance(parsed, dict) else None

    # --- routes ----------------------------------------------------------------
    def do_GET(self) -> None:  # noqa: N802 (name required by BaseHTTPRequestHandler)
        if self.path == "/health":
            self._send_json(200, {"service": SERVICE_NAME, "status": "ok"})
        else:
            self._send_json(404, {"error": "not_found"})

    def do_POST(self) -> None:  # noqa: N802
        if self.path != "/pay":
            self._send_json(404, {"error": "not_found"})
            return
        body = self._read_json()
        if body is None:
            self._send_json(400, {"error": "invalid_json"})
            return
        amount = body.get("amount", 0)
        if not isinstance(amount, (int, float)) or isinstance(amount, bool) or amount < 0:
            self._send_json(400, {"error": "invalid_amount"})
            return
        self._send_json(200, {"status": "paid", "payment_id": f"pay-{uuid.uuid4().hex[:12]}", "amount": amount})

    def log_message(self, fmt: str, *args) -> None:
        # One readable line per request, e.g. "[payment] POST /pay 200".
        print(f"[{SERVICE_NAME}] {self.command} {self.path} {args[1] if len(args) > 1 else ''}", flush=True)


def create_server(port: int = DEFAULT_PORT, host: str = "0.0.0.0") -> ThreadingHTTPServer:
    """Builds the server without starting it (used by the tests)."""
    return ThreadingHTTPServer((host, port), PaymentHandler)


def main() -> None:
    port = int(os.environ.get("PAYMENT_PORT", DEFAULT_PORT))
    server = create_server(port)
    print(f"[{SERVICE_NAME}] listening on http://0.0.0.0:{port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
