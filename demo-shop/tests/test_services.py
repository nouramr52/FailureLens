"""Tests for the two demo services. Standard library only (no pytest needed):

    python -m unittest discover -s demo-shop/tests -v

Each test starts real HTTP servers on free ports in background threads and calls them
over HTTP, so this checks the actual endpoints, not mocked functions.

The "slow payment" stub below exists ONLY in this test file, to prove that the
configurable timeout works. It is not a fault-injection tool; Person 4 owns that.
"""

from __future__ import annotations

import importlib.util
import json
import os
import threading
import time
import unittest
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load(name: str, path: Path):
    """Loads checkout/app.py and payment/app.py under distinct module names."""
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


payment_app = load("demo_payment_app", ROOT / "payment" / "app.py")
checkout_app = load("demo_checkout_app", ROOT / "checkout" / "app.py")
checkout_config = load("demo_checkout_config", ROOT / "checkout" / "config.py")


def start(server: ThreadingHTTPServer) -> str:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{server.server_address[1]}"


def request(method: str, url: str, body: dict | None = None) -> tuple[int, dict]:
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read())
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read())


class SlowPaymentHandler(BaseHTTPRequestHandler):
    """Test-only stand-in for "Payment answering after 1.5 s"."""

    delay_seconds = 1.5

    def do_POST(self) -> None:  # noqa: N802
        time.sleep(self.delay_seconds)
        data = b'{"status": "paid"}'
        try:
            self.send_response(200)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass  # Checkout already gave up; expected in the timeout test.

    def log_message(self, *args) -> None:
        pass


class DemoServicesTest(unittest.TestCase):
    def setUp(self) -> None:
        self._env = dict(os.environ)
        self.servers: list[ThreadingHTTPServer] = []

    def tearDown(self) -> None:
        for server in self.servers:
            server.shutdown()
            server.server_close()
        os.environ.clear()
        os.environ.update(self._env)

    def serve(self, server: ThreadingHTTPServer) -> str:
        self.servers.append(server)
        return start(server)

    def checkout_pointing_at(self, payment_url: str, timeout: str | None) -> str:
        os.environ["PAYMENT_URL"] = payment_url
        if timeout is None:
            os.environ.pop("CHECKOUT_PAYMENT_TIMEOUT_SECONDS", None)
        else:
            os.environ["CHECKOUT_PAYMENT_TIMEOUT_SECONDS"] = timeout
        return self.serve(checkout_app.create_server(0, "127.0.0.1"))

    # --- Payment -------------------------------------------------------------
    def test_payment_pay_endpoint(self) -> None:
        url = self.serve(payment_app.create_server(0, "127.0.0.1"))
        status, body = request("POST", f"{url}/pay", {"amount": 25})
        self.assertEqual(status, 200)
        self.assertEqual(body["status"], "paid")
        self.assertEqual(body["amount"], 25)
        self.assertTrue(body["payment_id"].startswith("pay-"))
        self.assertEqual(request("GET", f"{url}/health")[0], 200)
        self.assertEqual(request("POST", f"{url}/pay", {"amount": -1})[0], 400)
        self.assertEqual(request("POST", f"{url}/refund", {})[0], 404)

    # --- Checkout configuration ----------------------------------------------
    def test_committed_default_timeout(self) -> None:
        """The value in checkout/config.py (5.0 in the original commit, 1.0 in the modified one)."""
        os.environ.pop("CHECKOUT_PAYMENT_TIMEOUT_SECONDS", None)
        self.assertIn(checkout_config.PAYMENT_TIMEOUT_SECONDS, (5.0, 1.0))
        self.assertEqual(checkout_config.payment_timeout_seconds(), checkout_config.PAYMENT_TIMEOUT_SECONDS)

    def test_timeout_env_override(self) -> None:
        os.environ["CHECKOUT_PAYMENT_TIMEOUT_SECONDS"] = "1"
        self.assertEqual(checkout_config.payment_timeout_seconds(), 1.0)
        os.environ["CHECKOUT_PAYMENT_TIMEOUT_SECONDS"] = "0"
        with self.assertRaises(ValueError):
            checkout_config.payment_timeout_seconds()

    def test_health_reports_active_timeout_and_payment_url(self) -> None:
        url = self.checkout_pointing_at("http://127.0.0.1:9", "1")
        status, body = request("GET", f"{url}/health")
        self.assertEqual(status, 200)
        self.assertEqual(body["payment_timeout_seconds"], 1.0)
        self.assertEqual(body["payment_url"], "http://127.0.0.1:9")

    # --- Checkout -> Payment -------------------------------------------------
    def test_checkout_calls_payment_by_url(self) -> None:
        payment_url = self.serve(payment_app.create_server(0, "127.0.0.1"))
        url = self.checkout_pointing_at(payment_url, None)
        status, body = request("POST", f"{url}/checkout", {"amount": 42})
        self.assertEqual(status, 200)
        self.assertEqual(body["status"], "completed")
        self.assertEqual(body["payment"]["amount"], 42)

    def test_one_second_timeout_fails_when_payment_takes_1_5_seconds(self) -> None:
        slow_url = self.serve(ThreadingHTTPServer(("127.0.0.1", 0), SlowPaymentHandler))
        url = self.checkout_pointing_at(slow_url, "1")
        started = time.monotonic()
        status, body = request("POST", f"{url}/checkout", {"amount": 1})
        self.assertEqual(status, 504)
        self.assertEqual(body["error"], "payment_timeout")
        self.assertLess(time.monotonic() - started, 1.45)

    def test_five_second_timeout_tolerates_1_5_second_payment(self) -> None:
        slow_url = self.serve(ThreadingHTTPServer(("127.0.0.1", 0), SlowPaymentHandler))
        url = self.checkout_pointing_at(slow_url, "5")
        status, body = request("POST", f"{url}/checkout", {"amount": 1})
        self.assertEqual(status, 200)
        self.assertEqual(body["status"], "completed")

    def test_payment_down_is_502_not_success(self) -> None:
        # 5 s timeout: Windows retries a refused connection for ~2 s before reporting it.
        url = self.checkout_pointing_at("http://127.0.0.1:9", "5")
        status, body = request("POST", f"{url}/checkout", {"amount": 1})
        self.assertEqual(status, 502)
        self.assertEqual(body["error"], "payment_unavailable")


if __name__ == "__main__":
    unittest.main()
