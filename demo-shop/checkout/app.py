"""Checkout service for the FailureLens demo (Person 1).

    POST /checkout -> calls Payment's POST /pay at PAYMENT_URL, waiting at most
                      PAYMENT_TIMEOUT_SECONDS (see config.py)
                      200 {"status": "completed", "payment": {...}}
                      504 {"error": "payment_timeout", "timeout_seconds": ...}
                      502 {"error": "payment_unavailable" | "payment_error", ...}
    GET  /health   -> 200 {"service": "checkout", "status": "ok",
                           "payment_url": ..., "payment_timeout_seconds": ...}

/health reports the timeout that is actually active, so Person 4's readiness check can
record which version (5 s or 1 s) was running. Standard library only.

Run:  python checkout/app.py           (listens on CHECKOUT_PORT, default 8001)
"""

from __future__ import annotations

import json
import os
import socket
import sys
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

# Allow "python checkout/app.py" as well as "python -m checkout.app".
sys.path.insert(0, str(Path(__file__).resolve().parent))
import config  # noqa: E402

SERVICE_NAME = "checkout"
DEFAULT_PORT = 8001


def call_payment(amount: float, base_url: str, timeout_seconds: float) -> tuple[int, dict]:
    """Calls Payment's /pay. Returns (HTTP status for our caller, JSON body).

    The only place that talks to Payment. A slow Payment raises a timeout inside urllib,
    which becomes 504 here. That 504 is the failure the timeout hypothesis predicts.
    """
    request = urllib.request.Request(
        f"{base_url}/pay",
        data=json.dumps({"amount": amount}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    started = time.monotonic()
    try:
        with urllib.request.urlopen(request, timeout=timeout_seconds) as response:
            payment = json.loads(response.read() or b"{}")
            return 200, {"status": "completed", "payment": payment, "payment_ms": _elapsed_ms(started)}
    except (socket.timeout, TimeoutError):
        return 504, _timeout_body(timeout_seconds, started)
    except urllib.error.HTTPError as err:
        return 502, {"error": "payment_error", "payment_status": err.code, "payment_ms": _elapsed_ms(started)}
    except urllib.error.URLError as err:
        # urllib wraps a connect/read timeout in URLError on some Python versions.
        if isinstance(err.reason, (socket.timeout, TimeoutError)):
            return 504, _timeout_body(timeout_seconds, started)
        return 502, {"error": "payment_unavailable", "detail": str(err.reason), "payment_ms": _elapsed_ms(started)}


def _elapsed_ms(started: float) -> int:
    return round((time.monotonic() - started) * 1000)


def _timeout_body(timeout_seconds: float, started: float) -> dict:
    return {"error": "payment_timeout", "timeout_seconds": timeout_seconds, "payment_ms": _elapsed_ms(started)}


class CheckoutHandler(BaseHTTPRequestHandler):
    server_version = "FailureLensCheckout/1.0"

    def _send_json(self, status: int, body: dict) -> None:
        data = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/health":
            self._send_json(
                200,
                {
                    "service": SERVICE_NAME,
                    "status": "ok",
                    "payment_url": config.payment_url(),
                    "payment_timeout_seconds": config.payment_timeout_seconds(),
                },
            )
        else:
            self._send_json(404, {"error": "not_found"})

    def do_POST(self) -> None:  # noqa: N802
        if self.path != "/checkout":
            self._send_json(404, {"error": "not_found"})
            return
        length = int(self.headers.get("Content-Length") or 0)
        try:
            body = json.loads(self.rfile.read(length)) if length else {}
        except (ValueError, UnicodeDecodeError):
            self._send_json(400, {"error": "invalid_json"})
            return
        amount = body.get("amount", 10) if isinstance(body, dict) else None
        if not isinstance(amount, (int, float)) or isinstance(amount, bool) or amount < 0:
            self._send_json(400, {"error": "invalid_amount"})
            return
        status, result = call_payment(amount, config.payment_url(), config.payment_timeout_seconds())
        self._send_json(status, result)

    def log_message(self, fmt: str, *args) -> None:
        print(f"[{SERVICE_NAME}] {self.command} {self.path} {args[1] if len(args) > 1 else ''}", flush=True)


def create_server(port: int = DEFAULT_PORT, host: str = "0.0.0.0") -> ThreadingHTTPServer:
    return ThreadingHTTPServer((host, port), CheckoutHandler)


def main() -> None:
    port = int(os.environ.get("CHECKOUT_PORT", DEFAULT_PORT))
    server = create_server(port)
    print(
        f"[{SERVICE_NAME}] listening on http://0.0.0.0:{port} -> payment {config.payment_url()} "
        f"(timeout {config.payment_timeout_seconds()} s)",
        flush=True,
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
