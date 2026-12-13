"""End-to-end API, validation, atomicity, and persistence tests for FailureLens backend."""

import copy
import json
from pathlib import Path
from uuid import UUID, uuid4

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.main import app
from app.models import (
    Analysis,
    ChangeSet,
    Component,
    ComponentRelationship,
    ExperimentRun,
    Hypothesis,
    Project,
    RiskPrediction,
    Snapshot,
    analysis_components,
)

EXAMPLES_PATH = Path(__file__).resolve().parent.parent / "examples" / "checkout_timeout_examples.json"


def load_examples() -> dict:
    return json.loads(EXAMPLES_PATH.read_text(encoding="utf-8"))


def assert_unified_error(response, expected_status: int, expected_code: str | None = None) -> dict:
    assert response.status_code == expected_status, response.text
    body = response.json()
    assert set(body.keys()) == {"error"}, f"Unexpected error envelope: {body}"
    err = body["error"]
    assert set(err.keys()) == {"code", "message", "details"}
    assert isinstance(err["code"], str) and err["code"]
    assert isinstance(err["message"], str) and err["message"]
    assert isinstance(err["details"], list)
    if expected_code is not None:
        assert err["code"] == expected_code, f"Expected code {expected_code}, got {err['code']}"
    return err


def get_table_counts(db: Session) -> dict[str, int]:
    return {
        "projects": db.scalar(select(func.count()).select_from(Project)) or 0,
        "components": db.scalar(select(func.count()).select_from(Component)) or 0,
        "component_relationships": (
            db.scalar(select(func.count()).select_from(ComponentRelationship)) or 0
        ),
        "change_sets": db.scalar(select(func.count()).select_from(ChangeSet)) or 0,
        "snapshots": db.scalar(select(func.count()).select_from(Snapshot)) or 0,
        "analyses": db.scalar(select(func.count()).select_from(Analysis)) or 0,
        "analysis_components": db.scalar(select(func.count()).select_from(analysis_components)) or 0,
        "hypotheses": db.scalar(select(func.count()).select_from(Hypothesis)) or 0,
        "experiment_runs": db.scalar(select(func.count()).select_from(ExperimentRun)) or 0,
        "risk_predictions": db.scalar(select(func.count()).select_from(RiskPrediction)) or 0,
    }


def create_checkout_slice(client: TestClient) -> dict:
    """Create the full Checkout 5s -> 1s timeout slice using the shared example payloads."""
    examples = load_examples()

    # 1. Create Project
    proj_resp = client.post("/api/v1/projects", json=examples["step_1_create_project"]["payload"])
    assert proj_resp.status_code == 201, proj_resp.text
    project = proj_resp.json()
    project_id = project["id"]

    # 2. Create Atomic Analysis Bundle (Person 3)
    bundle_payload = copy.deepcopy(examples["step_2_create_analysis_bundle"]["payload"])
    bundle_payload["project_id"] = project_id
    analysis_resp = client.post("/api/v1/analyses", json=bundle_payload)
    assert analysis_resp.status_code == 201, analysis_resp.text
    analysis = analysis_resp.json()

    checkout_component = next(c for c in analysis["components"] if c["name"] == "checkout")
    initial_hypothesis = analysis["hypotheses"][0]

    # 3. Create Additional Standalone Hypothesis
    hyp_payload = copy.deepcopy(examples["step_3_create_additional_hypothesis"]["payload"])
    hyp_payload["project_id"] = project_id
    hyp_payload["analysis_id"] = analysis["id"]
    hyp_payload["component_id"] = checkout_component["id"]
    hyp_resp = client.post("/api/v1/hypotheses", json=hyp_payload)
    assert hyp_resp.status_code == 201, hyp_resp.text
    extra_hypothesis = hyp_resp.json()

    # 4. Create ExperimentRun (Person 4)
    exp_payload = copy.deepcopy(examples["step_4_create_experiment_run"]["payload"])
    exp_payload["project_id"] = project_id
    exp_payload["hypothesis_id"] = initial_hypothesis["id"]
    exp_payload["snapshot_id"] = analysis["snapshot_id"]
    exp_resp = client.post("/api/v1/experiment_runs", json=exp_payload)
    assert exp_resp.status_code == 201, exp_resp.text
    experiment_run = exp_resp.json()

    # 5. Create RiskPrediction (Person 5)
    risk_payload = copy.deepcopy(examples["step_5_create_risk_prediction"]["payload"])
    risk_payload["project_id"] = project_id
    risk_payload["snapshot_id"] = analysis["snapshot_id"]
    risk_resp = client.post("/api/v1/risk_predictions", json=risk_payload)
    assert risk_resp.status_code == 201, risk_resp.text
    risk_prediction = risk_resp.json()

    return {
        "project": project,
        "analysis": analysis,
        "checkout_component": checkout_component,
        "initial_hypothesis": initial_hypothesis,
        "extra_hypothesis": extra_hypothesis,
        "experiment_run": experiment_run,
        "risk_prediction": risk_prediction,
    }


# ---------------------------------------------------------------------------
# (a) Full Checkout Timeout End-to-End Slice
# ---------------------------------------------------------------------------


def test_full_checkout_timeout_slice_save_and_read(client: TestClient) -> None:
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok", "database": "connected"}

    slice_data = create_checkout_slice(client)
    project_id = slice_data["project"]["id"]
    analysis_id = slice_data["analysis"]["id"]
    snapshot_id = slice_data["analysis"]["snapshot_id"]
    commit_id = slice_data["analysis"]["snapshot"]["commit_id"]
    hypothesis_id = slice_data["initial_hypothesis"]["id"]

    # Read Project & sub-resources
    proj_get = client.get(f"/api/v1/projects/{project_id}")
    assert proj_get.status_code == 200
    assert proj_get.json()["name"] == "FailureLens Checkout Demo"

    comps = client.get(f"/api/v1/projects/{project_id}/components").json()
    assert {c["name"] for c in comps} == {"checkout", "payment"}

    rels = client.get(f"/api/v1/projects/{project_id}/component_relationships").json()
    assert len(rels) == 1
    assert rels[0]["relation_type"] == "calls"
    assert rels[0]["provenance"] == "static_ast_analysis"

    # Read Analysis by ID and filtered lists
    analysis_get = client.get(f"/api/v1/analyses/{analysis_id}")
    assert analysis_get.status_code == 200
    analysis_body = analysis_get.json()
    assert analysis_body["change_set"]["diff_details"]["old_value"] == 5000
    assert analysis_body["change_set"]["diff_details"]["new_value"] == 1000
    assert len(analysis_body["components"]) == 2
    assert len(analysis_body["relationships"]) == 1
    assert len(analysis_body["hypotheses"]) == 2

    filtered_analyses = client.get(
        "/api/v1/analyses",
        params={"project_id": project_id, "snapshot_id": snapshot_id, "commit_id": commit_id},
    )
    assert filtered_analyses.status_code == 200
    assert [a["id"] for a in filtered_analyses.json()] == [analysis_id]

    # Read Hypotheses filtered by parent IDs
    hyps_resp = client.get(
        "/api/v1/hypotheses",
        params={"project_id": project_id, "analysis_id": analysis_id},
    )
    assert hyps_resp.status_code == 200
    assert len(hyps_resp.json()) == 2

    # Read ExperimentRuns filtered by hypothesis_id, snapshot_id, analysis_id
    runs_resp = client.get(
        "/api/v1/experiment_runs",
        params={
            "project_id": project_id,
            "hypothesis_id": hypothesis_id,
            "snapshot_id": snapshot_id,
            "analysis_id": analysis_id,
        },
    )
    assert runs_resp.status_code == 200
    runs = runs_resp.json()
    assert len(runs) == 1
    assert runs[0]["outcome"] == "observed"
    assert runs[0]["cleanup_state"] == "verified_clean"

    # Read RiskPredictions filtered by project_id, snapshot_id, commit_id
    risks_resp = client.get(
        "/api/v1/risk_predictions",
        params={"project_id": project_id, "snapshot_id": snapshot_id, "commit_id": commit_id},
    )
    assert risks_resp.status_code == 200
    risks = risks_resp.json()
    assert len(risks) == 1
    assert risks[0]["scope"] == "commit_defect_baseline"
    assert risks[0]["predicted_label"] == "high_risk"


# ---------------------------------------------------------------------------
# (b) Validation Errors, Broken FKs, Cross-Project Rejection, Atomic Rollback
# ---------------------------------------------------------------------------


def test_rejects_unknown_fields_and_missing_required_fields(
    client: TestClient, session_factory
) -> None:
    examples = load_examples()
    with session_factory() as db:
        before = get_table_counts(db)

    # Unknown top-level field on project
    bad_project = dict(examples["step_1_create_project"]["payload"], unexpected_flag=True)
    resp = client.post("/api/v1/projects", json=bad_project)
    err = assert_unified_error(resp, 422, "VALIDATION_ERROR")
    assert any(d["type"] == "extra_forbidden" for d in err["details"])

    # Missing required field on project
    resp_missing = client.post("/api/v1/projects", json={"name": "Missing Repo URL"})
    assert_unified_error(resp_missing, 422, "VALIDATION_ERROR")

    # Unknown nested field inside analysis bundle (change_set)
    proj = client.post("/api/v1/projects", json=examples["step_1_create_project"]["payload"]).json()
    bad_bundle = copy.deepcopy(examples["step_2_create_analysis_bundle"]["payload"])
    bad_bundle["project_id"] = proj["id"]
    bad_bundle["change_set"]["extra_nested_key"] = "should_fail"
    resp_bundle = client.post("/api/v1/analyses", json=bad_bundle)
    err_bundle = assert_unified_error(resp_bundle, 422, "VALIDATION_ERROR")
    assert any(d["type"] == "extra_forbidden" for d in err_bundle["details"])

    with session_factory() as db:
        after = get_table_counts(db)
    # Only the 1 valid project was created; 0 rows in all bundle tables
    assert after["projects"] == before["projects"] + 1
    for table in [
        "components",
        "component_relationships",
        "change_sets",
        "snapshots",
        "analyses",
        "analysis_components",
        "hypotheses",
    ]:
        assert after[table] == before[table], f"Partial row leaked into {table}"


def test_rejects_invalid_outcome_enum_and_invalid_scope(client: TestClient, session_factory) -> None:
    examples = load_examples()
    slice_data = create_checkout_slice(client)
    project_id = slice_data["project"]["id"]
    hypothesis_id = slice_data["initial_hypothesis"]["id"]
    snapshot_id = slice_data["analysis"]["snapshot_id"]

    with session_factory() as db:
        before = get_table_counts(db)

    # Invalid experiment outcome enum
    bad_run = copy.deepcopy(examples["step_4_create_experiment_run"]["payload"])
    bad_run["project_id"] = project_id
    bad_run["hypothesis_id"] = hypothesis_id
    bad_run["snapshot_id"] = snapshot_id
    bad_run["outcome"] = "confirmed"  # Not in {observed, not_observed, inconclusive, not_run}
    resp_run = client.post("/api/v1/experiment_runs", json=bad_run)
    assert_unified_error(resp_run, 422, "VALIDATION_ERROR")

    # Invalid risk prediction scope (must equal commit_defect_baseline)
    bad_risk = copy.deepcopy(examples["step_5_create_risk_prediction"]["payload"])
    bad_risk["project_id"] = project_id
    bad_risk["snapshot_id"] = snapshot_id
    bad_risk["scope"] = "release_level_custom"
    resp_risk = client.post("/api/v1/risk_predictions", json=bad_risk)
    assert_unified_error(resp_risk, 422, "VALIDATION_ERROR")

    with session_factory() as db:
        after = get_table_counts(db)
    assert after == before


def test_rejects_broken_foreign_keys_with_zero_rows_persisted(
    client: TestClient, session_factory
) -> None:
    examples = load_examples()
    random_uuid = str(uuid4())

    with session_factory() as db:
        before = get_table_counts(db)

    # Broken project_id in analysis bundle
    bad_bundle = copy.deepcopy(examples["step_2_create_analysis_bundle"]["payload"])
    bad_bundle["project_id"] = random_uuid
    resp = client.post("/api/v1/analyses", json=bad_bundle)
    assert_unified_error(resp, 400, "INVALID_REFERENCE")

    # Broken foreign keys in hypothesis, experiment_run, risk_prediction
    bad_hyp = copy.deepcopy(examples["step_3_create_additional_hypothesis"]["payload"])
    bad_hyp["project_id"] = random_uuid
    assert_unified_error(client.post("/api/v1/hypotheses", json=bad_hyp), 400, "INVALID_REFERENCE")

    bad_exp = copy.deepcopy(examples["step_4_create_experiment_run"]["payload"])
    bad_exp["project_id"] = random_uuid
    assert_unified_error(
        client.post("/api/v1/experiment_runs", json=bad_exp), 400, "INVALID_REFERENCE"
    )

    bad_risk = copy.deepcopy(examples["step_5_create_risk_prediction"]["payload"])
    bad_risk["project_id"] = random_uuid
    assert_unified_error(
        client.post("/api/v1/risk_predictions", json=bad_risk), 400, "INVALID_REFERENCE"
    )

    # 404 unified error on unknown resource ID
    assert_unified_error(client.get(f"/api/v1/analyses/{random_uuid}"), 404, "NOT_FOUND")

    with session_factory() as db:
        after = get_table_counts(db)
    assert after == before


def test_rejects_cross_project_links_and_rolls_back_atomic_bundle(
    client: TestClient, session_factory
) -> None:
    examples = load_examples()

    # Project A with a full slice
    slice_a = create_checkout_slice(client)
    snapshot_a_id = slice_a["analysis"]["snapshot_id"]
    analysis_a_id = slice_a["analysis"]["id"]
    component_a_id = slice_a["checkout_component"]["id"]
    hypothesis_a_id = slice_a["initial_hypothesis"]["id"]

    # Project B (completely separate project)
    proj_b = client.post(
        "/api/v1/projects",
        json={"name": "Project B Isolated", "repo_url": "https://github.com/failurelens/project-b"},
    ).json()
    project_b_id = proj_b["id"]

    with session_factory() as db:
        before = get_table_counts(db)

    # 1. Cross-project snapshot_id inside atomic Analysis bundle for Project B
    cross_bundle = copy.deepcopy(examples["step_2_create_analysis_bundle"]["payload"])
    cross_bundle["project_id"] = project_b_id
    del cross_bundle["snapshot"]
    cross_bundle["snapshot_id"] = snapshot_a_id  # Belongs to Project A!
    resp_cross_bundle = client.post("/api/v1/analyses", json=cross_bundle)
    assert_unified_error(resp_cross_bundle, 400, "CROSS_PROJECT_REFERENCE")

    # 2. Mid-transaction rollback inside atomic Analysis bundle:
    #    Valid ChangeSet, Snapshot, Components, Relationships, and Analysis,
    #    but the initial hypothesis references a component from Project A!
    mid_fail_bundle = copy.deepcopy(examples["step_2_create_analysis_bundle"]["payload"])
    mid_fail_bundle["project_id"] = project_b_id
    mid_fail_bundle["hypotheses"][0] = {
        "component_id": component_a_id,  # Belongs to Project A!
        "scenario": "Should trigger full transaction rollback",
        "conditions": {"injected_latency_ms": 1500},
        "source": "rule_engine",
        "proposed_test": {"tool": "toxiproxy"},
    }
    resp_mid_fail = client.post("/api/v1/analyses", json=mid_fail_bundle)
    assert_unified_error(resp_mid_fail, 400, "CROSS_PROJECT_REFERENCE")

    # 3. Cross-project links on standalone Hypothesis, ExperimentRun, RiskPrediction
    cross_hyp = copy.deepcopy(examples["step_3_create_additional_hypothesis"]["payload"])
    cross_hyp["project_id"] = project_b_id
    cross_hyp["analysis_id"] = analysis_a_id
    cross_hyp["component_id"] = component_a_id
    assert_unified_error(
        client.post("/api/v1/hypotheses", json=cross_hyp), 400, "CROSS_PROJECT_REFERENCE"
    )

    cross_run = copy.deepcopy(examples["step_4_create_experiment_run"]["payload"])
    cross_run["project_id"] = project_b_id
    cross_run["hypothesis_id"] = hypothesis_a_id
    cross_run["snapshot_id"] = snapshot_a_id
    assert_unified_error(
        client.post("/api/v1/experiment_runs", json=cross_run), 400, "CROSS_PROJECT_REFERENCE"
    )

    cross_risk = copy.deepcopy(examples["step_5_create_risk_prediction"]["payload"])
    cross_risk["project_id"] = project_b_id
    cross_risk["snapshot_id"] = snapshot_a_id
    assert_unified_error(
        client.post("/api/v1/risk_predictions", json=cross_risk), 400, "CROSS_PROJECT_REFERENCE"
    )

    # Assert ZERO rows were added to ANY table by all the rejected requests above
    with session_factory() as db:
        after = get_table_counts(db)
    assert after == before, f"Rows leaked after rejected/rolled-back calls: {before} -> {after}"


# ---------------------------------------------------------------------------
# (c) Data Persistence Across Fresh Sessions & Clients
# ---------------------------------------------------------------------------


def test_data_persists_across_fresh_sessions_and_clients(
    client: TestClient, session_factory
) -> None:
    slice_data = create_checkout_slice(client)
    project_id = UUID(slice_data["project"]["id"])
    analysis_id = UUID(slice_data["analysis"]["id"])
    hypothesis_id = UUID(slice_data["initial_hypothesis"]["id"])
    experiment_run_id = UUID(slice_data["experiment_run"]["id"])
    risk_prediction_id = UUID(slice_data["risk_prediction"]["id"])

    # Verify directly from a brand-new SQLAlchemy session (post-commit durability)
    with session_factory() as fresh_db:
        persisted_project = fresh_db.get(Project, project_id)
        assert persisted_project is not None
        assert persisted_project.name == "FailureLens Checkout Demo"

        persisted_analysis = fresh_db.get(Analysis, analysis_id)
        assert persisted_analysis is not None
        assert len(persisted_analysis.components) == 2

        persisted_hyp = fresh_db.get(Hypothesis, hypothesis_id)
        assert persisted_hyp is not None

        persisted_run = fresh_db.get(ExperimentRun, experiment_run_id)
        assert persisted_run is not None
        assert persisted_run.outcome.value == "observed"

        persisted_risk = fresh_db.get(RiskPrediction, risk_prediction_id)
        assert persisted_risk is not None
        assert persisted_risk.scope == "commit_defect_baseline"

    # Verify via a brand-new TestClient instance reading back from the database
    with TestClient(app) as fresh_client:
        resp = fresh_client.get(f"/api/v1/analyses/{analysis_id}")
        assert resp.status_code == 200
        assert resp.json()["id"] == str(analysis_id)
        assert len(resp.json()["hypotheses"]) == 2
