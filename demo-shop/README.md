# demo-shop — tiny Checkout and Payment services (Person 1)

The two services used by the FailureLens demonstration. **Checkout calls Payment.** One commit changes Checkout's timeout for Payment from **5 seconds to 1 second**. FailureLens analyses that commit (Person 3), Model A scores it (Person 5), and Person 4 measures what happens when Payment is slowed down.

Only the Python standard library is used (Python 3.10+). There is nothing to install.

```
demo-shop/
├── payment/app.py        POST /pay, GET /health                      (port 8002)
├── checkout/app.py       POST /checkout → Payment /pay, GET /health   (port 8001)
├── checkout/config.py    PAYMENT_TIMEOUT_SECONDS  ← the line the demo commit changes
└── tests/test_services.py
```

## Endpoints

| Service | Request | Response |
| :--- | :--- | :--- |
| Payment | `POST /pay` `{"amount": 12}` | `200 {"status":"paid","payment_id":"pay-…","amount":12}`; `400` for a negative amount or invalid JSON |
| Payment | `GET /health` | `200 {"service":"payment","status":"ok"}` |
| Checkout | `POST /checkout` `{"amount": 12}` | `200 {"status":"completed","payment":{…},"payment_ms":…}` |
| | | `504 {"error":"payment_timeout","timeout_seconds":1.0,…}` when Payment is slower than the timeout |
| | | `502 {"error":"payment_unavailable"…}` when Payment cannot be reached; `502 payment_error` when Payment answers with an error |
| Checkout | `GET /health` | `200 {"service":"checkout","status":"ok","payment_url":"…","payment_timeout_seconds":5.0}` — shows the timeout that is **actually active** |

## Configuration

| Setting | Where | Default |
| :--- | :--- | :--- |
| Timeout Checkout waits for Payment | `checkout/config.py` → `PAYMENT_TIMEOUT_SECONDS`, or env `CHECKOUT_PAYMENT_TIMEOUT_SECONDS` | `5.0` (original), `1.0` (modified commit) |
| Payment address | `checkout/config.py` → `PAYMENT_URL`, or env `PAYMENT_URL` | `http://127.0.0.1:8002` |
| Ports | env `CHECKOUT_PORT`, `PAYMENT_PORT` | `8001`, `8002` |

Use `127.0.0.1`, not `localhost`. On Windows, `localhost` tries IPv6 first, which adds about 2 seconds per call. With the 1-second version, every checkout would then time out even when Payment is fast.

## The two Git versions

1. **Original:** `PAYMENT_TIMEOUT_SECONDS = 5.0`
2. **Modified:** a second commit changes only that line to `PAYMENT_TIMEOUT_SECONDS = 1.0`

Person 3's analysis takes the two commit IDs and records the change as "timeout 5 s → 1 s".

## Run

Run each command in its own terminal, inside `demo-shop/`:

```powershell
python payment/app.py
```

```powershell
python checkout/app.py
```

Check:

```powershell
curl.exe -s -X POST http://127.0.0.1:8001/checkout -H "Content-Type: application/json" -d '{\"amount\": 12}'
```

```powershell
curl.exe -s http://127.0.0.1:8001/health
```

## Test

Run from the repository root:

```powershell
python -m unittest discover -s demo-shop/tests -v
```

There are 8 tests. They start real servers on free ports and check:

- Payment's `/pay` and `/health` endpoints.
- Checkout calling Payment by URL.
- The timeout setting and its environment override.
- That `/health` reports the active timeout.
- **1 s timeout + Payment taking 1.5 s → 504**, while **5 s timeout + 1.5 s → 200**.
- Payment down → 502 (never a fake success).

The slow Payment in the tests is a stub that exists only inside the test file. It is not a fault-injection tool.

## Not part of this folder (other owners)

- Dockerfiles, Docker Compose and Toxiproxy (Person 4). Point `PAYMENT_URL` at the Toxiproxy listener.
- Fault injection, workload and measurements (Person 4). Neither service ever sleeps or fakes a delay.
- Reading the Git change (Person 3) and Model A (Person 5).
