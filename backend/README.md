# FailureLens Backend (FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL)

Persistent storage and REST API (`/api/v1`) for the FailureLens graduation project.

## Prerequisites

- Python 3.11+
- Local PostgreSQL running on `localhost:5432` with a database named `failurelens`:
  ```sql
  CREATE DATABASE failurelens;
  ```

## Quick Start (Windows PowerShell)

Run all commands from the `backend/` directory:

```powershell
cd backend

# 1. Create and activate a virtual environment
python -m venv venv
.\venv\Scripts\Activate.ps1

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment variables (update password if needed)
Copy-Item .env.example .env -ErrorAction SilentlyContinue
# Edit backend\.env -> DATABASE_URL=postgresql://postgres:<password>@localhost:5432/failurelens

# 4. Run database migrations
alembic upgrade head

# 5. Start the API server (local-only bind)
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Interactive OpenAPI docs will be available at:
- Swagger UI: http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc

## Running Tests

With your virtual environment active and PostgreSQL migrated (`alembic upgrade head`):

```powershell
pytest -v
```

*(Optional)* To target a separate test database without touching `failurelens`, set `TEST_DATABASE_URL`:

```powershell
$env:TEST_DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/failurelens_test"
pytest -v
```

## API Endpoints (`/api/v1`)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Health check and DB connectivity check |
| `POST` | `/api/v1/projects` | Create a project |
| `GET` | `/api/v1/projects` | List projects |
| `GET` | `/api/v1/projects/{project_id}` | Get project by ID |
| `GET` | `/api/v1/projects/{project_id}/components` | List project components |
| `GET` | `/api/v1/projects/{project_id}/component_relationships` | List component dependency edges |
| `GET` | `/api/v1/projects/{project_id}/snapshots` | List snapshots (`?commit_id=`) |
| `GET` | `/api/v1/projects/{project_id}/change_sets` | List change sets |
| `POST` | `/api/v1/analyses` | Atomically store `ChangeSet` + `Snapshot` + `Components`/`Relationships` + `Analysis` + optional initial `Hypotheses` |
| `GET` | `/api/v1/analyses` | List analyses (`?project_id=&change_set_id=&snapshot_id=&commit_id=`) |
| `GET` | `/api/v1/analyses/{analysis_id}` | Get analysis with nested change set, snapshot, components, relationships, and hypotheses |
| `POST` | `/api/v1/hypotheses` | Create a hypothesis linked to a project, analysis, and component |
| `GET` | `/api/v1/hypotheses` | List hypotheses (`?project_id=&analysis_id=&component_id=&source=`) |
| `GET` | `/api/v1/hypotheses/{hypothesis_id}` | Get hypothesis by ID |
| `POST` | `/api/v1/experiment_runs` | Record an experiment run (`outcome`: `observed`, `not_observed`, `inconclusive`, `not_run`) |
| `GET` | `/api/v1/experiment_runs` | List experiment runs (`?project_id=&hypothesis_id=&snapshot_id=&analysis_id=&outcome=`) |
| `GET` | `/api/v1/experiment_runs/{experiment_run_id}` | Get experiment run by ID |
| `POST` | `/api/v1/risk_predictions` | Record a commit defect baseline risk prediction (`scope` must equal `commit_defect_baseline`) |
| `GET` | `/api/v1/risk_predictions` | List risk predictions (`?project_id=&snapshot_id=&commit_id=&model_version=&predicted_label=`) |
| `GET` | `/api/v1/risk_predictions/{risk_prediction_id}` | Get risk prediction by ID |

## Schema & Validation Contract

- **Unknown fields rejected (`extra="forbid"`):** Any unrecognized top-level or nested JSON field returns `422 VALIDATION_ERROR` and persists zero rows.
- **Required fields & missing-data rules:**
  - All required scalar strings must be non-empty.
  - Missing configuration keys detected by Person 3 must be recorded explicitly in `snapshot.missing_fields` (never invented or guessed); missing model history features must not be invented (use `feature_set: "diff6"` with `la`, `ld`, `nf`, `nd`, `ns`, `ent`).
  - Missing risk predictions return an empty list (`[]`) on filtered queries — the API never fabricates zero-risk fallback predictions.
- **Strict enums & literals:**
  - `experiment_runs.outcome` must be one of: `observed`, `not_observed`, `inconclusive`, `not_run`.
  - `risk_predictions.scope` must equal `commit_defect_baseline` (enforced in both Pydantic and a PostgreSQL `CHECK` constraint).
  - `risk_predictions.score` and `threshold` must be in `[0.0, 1.0]`.
- **Relational & cross-project integrity:**
  - All parent/child relationships use real PostgreSQL foreign keys (never hidden inside JSON).
  - Cross-project links (e.g., referencing a `snapshot_id`, `analysis_id`, `component_id`, or `hypothesis_id` from Project A while creating a record under Project B) return `400 CROSS_PROJECT_REFERENCE`.
  - `POST /api/v1/analyses` runs inside a single atomic database transaction; any validation or reference error rolls back the entire bundle so zero partial rows remain.

## Local-Only Scope & Limitations

- **Local-only access:** This backend currently has no production user authentication/login layer (kept outside the current assignment scope). Keep the server bound to `127.0.0.1` for local development and integration only.
- **No background worker / job queue:** Storage endpoints persist and serve records synchronously; no background orchestration, Git diff extraction, fault execution, or ML training runs inside this service.

## Unified Error Format

All validation, foreign-key, cross-project, HTTP, and server errors return:

```json
{
  "error": {
    "code": "<ERROR_CODE>",
    "message": "<readable message>",
    "details": []
  }
}
```

## Teammate Example Payloads

Ready-to-use JSON payloads for the Checkout `5s -> 1s` timeout end-to-end slice are in [`examples/checkout_timeout_examples.json`](examples/checkout_timeout_examples.json).
