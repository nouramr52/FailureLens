"""Checkout timeout experiment (Person 4). Standard library only.

Hypothesis: "Checkout may time out when Payment takes longer than its timeout."
Target: demo-shop/docker-compose.yml (Checkout -> Toxiproxy -> Payment), started beforehand.

Steps: readiness -> baseline workload -> add Payment-path delay -> verify the delay is active
-> same workload under the fault -> outcome rule -> cleanup (always) -> ExperimentRun JSON.

    python experiments/checkout_timeout/run_experiment.py
    python experiments/checkout_timeout/run_experiment.py --api http://127.0.0.1:8000 \
        --project-id ... --hypothesis-id ... --snapshot-id ...

Outcomes follow the backend enum: observed / not_observed / inconclusive / not_run.
A staging reproduction does not prove a unique production cause.
"""

from __future__ import annotations

import argparse
import json
import statistics
import subprocess
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
COMPOSE_FILE = REPO / "demo-shop" / "docker-compose.yml"
UNAVAILABLE_MARKER = HERE / ".environment_unavailable"

CHECKOUT_URL = "http://127.0.0.1:8001"
PROXY_URL = "http://127.0.0.1:8666"  # the injected Checkout -> Payment path
TOXIPROXY_API = "http://127.0.0.1:8474"
PROXY_NAME = "checkout_to_payment"
TOXIC_NAME = "payment_latency"

# Fixed request profile and outcome rule. Declared before any run; never tuned after seeing results.
WORKLOAD = {"endpoint": "POST /checkout", "body": {"amount": 12}, "requests": 30, "concurrency": 5, "client_timeout_s": 10}
RULE = {
    "baseline_max_error_rate": 0.05,      # an unhealthy baseline makes the run inconclusive
    "activation_min_fraction": 0.9,       # measured delay must reach 90% of the injected latency
    "observed_min_timeout_rate": 0.5,     # >= 50% of fault requests return 504 -> observed
    "not_observed_max_error_rate": 0.05,  # <= 5% errors under the fault -> not_observed
}


def decide_outcome(baseline: dict | None, activation: dict | None, fault: dict | None) -> tuple[str, str]:
    """Pure outcome rule. Returns (outcome, reason)."""
    if baseline is None:
        return "not_run", "no workload executed"
    if baseline["error_rate"] > RULE["baseline_max_error_rate"]:
        return "inconclusive", f"baseline unhealthy (error rate {baseline['error_rate']:.2f})"
    if not activation or not activation.get("verified"):
        return "inconclusive", "fault activation could not be verified"
    if fault is None:
        return "inconclusive", "fault workload did not complete"
    if fault["timeout_rate"] >= RULE["observed_min_timeout_rate"]:
        return "observed", f"{fault['http_504_count']}/{fault['total_requests']} requests timed out (504) under the delay"
    if fault["error_rate"] <= RULE["not_observed_max_error_rate"]:
        return "not_observed", "Checkout stayed healthy under the verified delay"
    return "inconclusive", f"mixed result under the fault (504 rate {fault['timeout_rate']:.2f}, error rate {fault['error_rate']:.2f})"


# ---------------------------------------------------------------- HTTP helpers

def http(method: str, url: str, body: dict | None = None, timeout: float = 5) -> tuple[int, dict, float]:
    """Returns (status, json body, elapsed ms). Status 0 means no HTTP response."""
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={"Content-Type": "application/json"})
    started = time.monotonic()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read()
            status = resp.status
    except urllib.error.HTTPError as err:
        raw, status = err.read(), err.code
    except (urllib.error.URLError, TimeoutError, OSError) as err:
        return 0, {"error": str(err)}, (time.monotonic() - started) * 1000
    elapsed = (time.monotonic() - started) * 1000
    try:
        parsed = json.loads(raw) if raw else {}
    except ValueError:
        parsed = {"raw": raw[:200].decode(errors="replace")}
    return status, parsed, elapsed


def run_workload(log: list) -> dict:
    def one(_: int) -> dict:
        status, body, ms = http("POST", f"{CHECKOUT_URL}/checkout", WORKLOAD["body"], WORKLOAD["client_timeout_s"])
        return {"status": status, "ms": round(ms, 1), "error": body.get("error")}

    with ThreadPoolExecutor(max_workers=WORKLOAD["concurrency"]) as pool:
        results = list(pool.map(one, range(WORKLOAD["requests"])))
    log.extend(results)
    total = len(results)
    latencies = sorted(r["ms"] for r in results)
    n504 = sum(r["status"] == 504 for r in results)
    errors = sum(r["status"] != 200 for r in results)
    return {
        "total_requests": total,
        "success_count": total - errors,
        "http_504_count": n504,
        "other_error_count": errors - n504,
        "error_rate": round(errors / total, 3),
        "timeout_rate": round(n504 / total, 3),
        "p50_latency_ms": round(statistics.median(latencies), 1),
        "p95_latency_ms": latencies[max(0, int(round(0.95 * total)) - 1)],
        "max_latency_ms": latencies[-1],
    }


# ---------------------------------------------------------------- environment record

def sh(*args: str) -> str:
    try:
        return subprocess.run(args, cwd=REPO, capture_output=True, text=True, timeout=30).stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        return ""


def environment_record(checkout_health: dict) -> dict:
    containers = {}
    for cid in sh("docker", "compose", "-f", str(COMPOSE_FILE), "ps", "-q").split():
        name, image = (sh("docker", "inspect", "--format", "{{.Name}} {{.Image}}", cid).split(" ") + [""])[:2]
        containers[name.lstrip("/")] = image
    return {
        "git_commit": sh("git", "rev-parse", "HEAD"),
        "demo_shop_uncommitted_changes": bool(sh("git", "status", "--porcelain", "--", "demo-shop")),
        "container_images": containers,
        "active_checkout_config": {
            "payment_timeout_seconds": checkout_health.get("payment_timeout_seconds"),
            "payment_url": checkout_health.get("payment_url"),
        },
        "connections": "checkout -> toxiproxy:8666 (checkout_to_payment) -> payment:8002",
    }


# ---------------------------------------------------------------- fault control

def add_delay(latency_ms: int) -> dict:
    toxic = {"name": TOXIC_NAME, "type": "latency", "stream": "downstream", "toxicity": 1.0, "attributes": {"latency": latency_ms, "jitter": 0}}
    status, body, _ = http("POST", f"{TOXIPROXY_API}/proxies/{PROXY_NAME}/toxics", toxic)
    if status != 200:
        raise RuntimeError(f"toxiproxy refused the delay: {status} {body}")
    return body


def verify_activation(latency_ms: int) -> dict:
    status, toxics, _ = http("GET", f"{TOXIPROXY_API}/proxies/{PROXY_NAME}/toxics")
    listed = status == 200 and any(t.get("name") == TOXIC_NAME for t in toxics if isinstance(t, dict))
    pay_status, _, ms = http("POST", f"{PROXY_URL}/pay", {"amount": 1}, timeout=latency_ms / 1000 + 5)
    verified = listed and pay_status == 200 and ms >= RULE["activation_min_fraction"] * latency_ms
    return {"fault_injected": True, "proxy_toxic_active": listed, "probe_status": pay_status, "observed_downstream_delay_ms": round(ms), "verified": verified}


def cleanup() -> dict:
    """Removes the delay and checks recovery. Never raises."""
    http("DELETE", f"{TOXIPROXY_API}/proxies/{PROXY_NAME}/toxics/{TOXIC_NAME}")
    status, toxics, _ = http("GET", f"{TOXIPROXY_API}/proxies/{PROXY_NAME}/toxics")
    toxics_cleared = status == 200 and not toxics
    pay_status, _, pay_ms = http("POST", f"{PROXY_URL}/pay", {"amount": 1})
    co_status, _, co_ms = http("POST", f"{CHECKOUT_URL}/checkout", WORKLOAD["body"], WORKLOAD["client_timeout_s"])
    recovered = pay_status == 200 and pay_ms < 500 and co_status == 200
    state = "verified_clean" if toxics_cleared and recovered else "cleanup_failed"
    if state == "cleanup_failed":
        UNAVAILABLE_MARKER.write_text(f"cleanup failed at {datetime.now(timezone.utc).isoformat()}\n")
    return {"state": state, "toxics_cleared": toxics_cleared, "payment_probe_ms": round(pay_ms), "checkout_status_after": co_status, "checkout_ms_after": round(co_ms)}


# ---------------------------------------------------------------- run

def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--latency-ms", type=int, default=1500, help="delay added to the Checkout->Payment path")
    ap.add_argument("--api", help="backend base URL; posts to /api/v1/experiment_runs when ids are given")
    ap.add_argument("--project-id")
    ap.add_argument("--hypothesis-id")
    ap.add_argument("--snapshot-id")
    args = ap.parse_args()

    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    out = HERE / "results" / run_id
    out.mkdir(parents=True, exist_ok=True)
    requests_log: list = []
    notes: list[str] = []
    baseline = activation = fault = None
    environment: dict = {}
    cleanup_info = {"state": "not_needed"}

    try:
        # 1. Readiness: no experiment executes unless the target is up and its settings are known.
        if UNAVAILABLE_MARKER.exists():
            raise NotRun(f"environment marked unavailable after a failed cleanup ({UNAVAILABLE_MARKER.name}); reset it first")
        co_status, co_health, _ = http("GET", f"{CHECKOUT_URL}/health")
        pay_status, _, _ = http("GET", f"{PROXY_URL}/health")
        api_status, _, _ = http("GET", f"{TOXIPROXY_API}/version")
        if co_status != 200 or pay_status != 200 or api_status != 200:
            raise NotRun(f"target not ready (checkout {co_status}, payment via proxy {pay_status}, toxiproxy api {api_status})")
        environment = environment_record(co_health)
        http("DELETE", f"{TOXIPROXY_API}/proxies/{PROXY_NAME}/toxics/{TOXIC_NAME}")  # start from a clean path

        # 2. Baseline.
        baseline = run_workload(requests_log)
        for r in requests_log:
            r["phase"] = "baseline"

        # 3-4. Activate the delay and prove it is active.
        cleanup_info = {"state": "pending"}
        add_delay(args.latency_ms)
        activation = verify_activation(args.latency_ms)

        # 5. Same workload under the fault (only if activation is verified).
        if activation["verified"]:
            fault = run_workload(requests_log)
            for r in requests_log:
                r.setdefault("phase", "fault")
    except NotRun as err:
        notes.append(str(err))
    except KeyboardInterrupt:
        notes.append("interrupted by the operator")  # executed work is kept: not automatically not_run
    except Exception as err:  # noqa: BLE001 - recorded, then cleanup still runs
        notes.append(f"error: {err}")
    finally:
        if cleanup_info["state"] != "not_needed":
            cleanup_info = cleanup()

    outcome, reason = decide_outcome(baseline, activation, fault)
    if outcome == "not_run" and requests_log:
        outcome, reason = "inconclusive", "stopped during the baseline workload"
    if notes:
        reason = f"{reason}; " + "; ".join(notes)

    payload = {
        "project_id": args.project_id,
        "hypothesis_id": args.hypothesis_id,
        "snapshot_id": args.snapshot_id,
        "settings_workload": {
            **WORKLOAD,
            "injected_fault": {"tool": "toxiproxy", "proxy": PROXY_NAME, "type": "latency", "stream": "downstream", "latency_ms": args.latency_ms},
            "outcome_rule": RULE,
            "environment": environment,
            "run_id": run_id,
            "outcome_reason": reason,
        },
        "baseline_observations": baseline or {},
        "fault_observations": fault or {},
        "activation_check": activation or {"fault_injected": False},
        "cleanup_state": cleanup_info["state"],
        "outcome": outcome,
        "artifact_refs": {
            "requests_uri": f"experiments/checkout_timeout/results/{run_id}/requests.jsonl",
            "cleanup_uri": f"experiments/checkout_timeout/results/{run_id}/cleanup.json",
        },
    }
    (out / "requests.jsonl").write_text("".join(json.dumps(r) + "\n" for r in requests_log))
    (out / "cleanup.json").write_text(json.dumps(cleanup_info, indent=2))
    (out / "experiment_run.json").write_text(json.dumps(payload, indent=2))

    print(f"outcome: {outcome} ({reason})")
    print(f"cleanup: {cleanup_info['state']}")
    print(f"record:  {out / 'experiment_run.json'}")

    if args.api:
        if not (args.project_id and args.hypothesis_id and args.snapshot_id):
            print("not posted: --project-id, --hypothesis-id and --snapshot-id are required by the backend")
        else:
            status, body, _ = http("POST", f"{args.api.rstrip('/')}/api/v1/experiment_runs", payload, timeout=15)
            (out / "post_result.json").write_text(json.dumps({"status": status, "body": body}, indent=2))
            print(f"posted:  HTTP {status}")
    return 0 if outcome != "not_run" else 2


class NotRun(Exception):
    """Raised before any workload executes."""


if __name__ == "__main__":
    sys.exit(main())
