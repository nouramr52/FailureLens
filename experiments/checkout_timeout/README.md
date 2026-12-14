# Checkout timeout experiment (Person 4)

Hypothesis: **Checkout may time out when Payment takes longer than Checkout's timeout.**
Target: `demo-shop/docker-compose.yml`. Checkout calls Payment **through Toxiproxy**. Payment is not published to the host, so there is no path that bypasses the fault.

```
host :8001 ─► checkout ─► toxiproxy:8666 (checkout_to_payment) ─► payment:8002
host :8474 ─► toxiproxy API (the script adds/removes the delay)
host :8666 ─► the injected path itself (used to verify activation)
```

## Start, stop, reset

Run from the repository root.

```powershell
docker compose -f demo-shop/docker-compose.yml up -d --build --wait
```

```powershell
docker compose -f demo-shop/docker-compose.yml down
```

Reset after a failed cleanup: the script writes `experiments/checkout_timeout/.environment_unavailable` and refuses new runs until you restart the stack and delete that file.

```powershell
docker compose -f demo-shop/docker-compose.yml down; docker compose -f demo-shop/docker-compose.yml up -d --build --wait; Remove-Item experiments/checkout_timeout/.environment_unavailable
```

The image bakes in the committed `demo-shop/checkout/config.py`. To test a timeout that is not committed, set `CHECKOUT_PAYMENT_TIMEOUT_SECONDS` before `up`. `/health` records whatever is really active, so the run says which one was measured.

## Run

```powershell
python experiments/checkout_timeout/run_experiment.py
```

Optional: post to the backend (it requires existing project, hypothesis and snapshot IDs):

```powershell
python experiments/checkout_timeout/run_experiment.py --api http://127.0.0.1:8000 --project-id <id> --hypothesis-id <id> --snapshot-id <id>
```

Steps:

1. **Readiness.** Checkout `/health`, Payment `/health` through the proxy, and the Toxiproxy API must all answer. If they don't, the run is `not_run`. The run records the git commit, any uncommitted demo-shop changes, the container image IDs and the active timeout.
2. **Baseline.** A fixed request profile: 30 × `POST /checkout` at concurrency 5.
3. **Fault.** A Toxiproxy `latency` toxic (default 1500 ms) on the Payment response path.
4. **Activation check.** The toxic must be listed, and a direct `/pay` through the proxy must take at least 90 % of the latency. If it doesn't, the run is `inconclusive` and is never reported as rejected.
5. **Fault workload.** The same profile again.
6. **Cleanup** always runs, even after errors or Ctrl+C. It removes the toxic and checks recovery: fast `/pay` and a 200 from `/checkout`.

## Outcome rule (declared before any run, in `RULE`)

| Outcome | When |
| :--- | :--- |
| `observed` | Baseline healthy, activation verified, ≥ 50 % of fault requests return 504 |
| `not_observed` | Baseline healthy, activation verified, ≤ 5 % errors under the fault |
| `inconclusive` | Executed, but baseline unhealthy (> 5 % errors), activation unverified, a mixed result, or interrupted |
| `not_run` | Nothing executed (target not ready, or the environment is marked unavailable) |

Check the rule:

```powershell
python -m unittest experiments/checkout_timeout/test_outcome_rule.py
```

## Output

Each run writes `results/<run-id>/`:

- `experiment_run.json`: exactly the backend `ExperimentRunCreate` fields. Environment, rule and reason are kept inside `settings_workload`. The IDs are `null` unless given.
- `requests.jsonl`: every request with its phase, status and latency.
- `cleanup.json`: the cleanup check.

A staging reproduction shows the failure can happen under these conditions. It does not prove a unique production cause.
