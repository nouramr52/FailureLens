"""Checkout settings for the FailureLens demo.

THE LINE THE DEMO COMMIT CHANGES:
  * Original version (first commit):  PAYMENT_TIMEOUT_SECONDS = 5.0
  * Modified version (second commit): PAYMENT_TIMEOUT_SECONDS = 1.0

Person 3's analysis reads this file to record "timeout 5 s -> 1 s". Keep the value a
plain number on its own line so it is easy to diff.

Both values can also be overridden at start-up with environment variables (Person 4
sets them in the container setup). The file value is the default that Git versions.
"""

from __future__ import annotations

import os

# How long Checkout waits for Payment's /pay response before giving up (seconds).
PAYMENT_TIMEOUT_SECONDS = 5.0

# Where Payment lives. In Person 4's setup this points at the Toxiproxy listener.
# 127.0.0.1 rather than "localhost": on Windows "localhost" tries IPv6 first, which adds ~2 s
# per call and would make the 1-second version time out even when Payment is fast.
PAYMENT_URL = "http://127.0.0.1:8002"


def payment_timeout_seconds() -> float:
    """Timeout in seconds: CHECKOUT_PAYMENT_TIMEOUT_SECONDS if set, otherwise the value above."""
    raw = os.environ.get("CHECKOUT_PAYMENT_TIMEOUT_SECONDS")
    if raw is None or raw.strip() == "":
        return PAYMENT_TIMEOUT_SECONDS
    value = float(raw)
    if value <= 0:
        raise ValueError("CHECKOUT_PAYMENT_TIMEOUT_SECONDS must be greater than 0")
    return value


def payment_url() -> str:
    """Base URL of the Payment service: PAYMENT_URL env var if set, otherwise the value above."""
    return (os.environ.get("PAYMENT_URL") or PAYMENT_URL).rstrip("/")
