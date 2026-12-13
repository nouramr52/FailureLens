# P3 — Change Collection, Analysis and Backend Integration

## 1. Purpose

This document explains Person 3’s implementation, how to run it, what has been verified, and what remains unfinished.

The collector compares two committed versions of an application and reports:

- Changed files and Git statuses.
- Added and deleted line counts.
- Changed line locations.
- File categories.
- Declared component ownership.
- Supported configuration changes.
- Supported dependency-version changes.

An exporter converts saved collector output into the backend’s analysis-bundle format.

A local integration example has successfully:
1. Collected real Git changes.
2. Exported an analysis bundle.
3. Submitted it to the backend.
4. Retrieved the saved analysis through a separate GET request.

The implementation does not yet provide complete dependency impact, Model A features or root-cause diagnosis.

## 2. Responsibility Boundaries

### 2.1 Person 3

Person 3 is responsible for:

- Collecting and describing committed changes.
- Supported configuration and dependency extraction.
- Declared file-to-component mapping.
- Collector and exporter tests.
- Documentation and example outputs.
- Preparing the backend analysis bundle.
- Implementing assigned Model A features after definitions are agreed.
- Connecting collected changes to the agreed dependency-analysis interface.

### 2.2 Other team members

| Person | Responsibility relevant to P3 |
|---|---|
| P1 | Display collector and backend results in the frontend |
| P2 | Backend endpoints, database models, migrations and persistence |
| P4 | Graph/dependency engine setup and repairs, plus the agreed experiment work |
| P5 | Model A input definitions, training and prediction integration |

P3 does not own repairs to the graph engine.

## 3. Repositories and Local Environment

### 3.1 FailureLens repository

    C:\Users\pc\FailureLens

Contains the collector, exporter, tests, documentation and backend.

P3 works on branch:

    nour

### 3.2 Manual test repository

    C:\Users\pc\P3-collector-test

Contains controlled examples with known changes.

It is the application being inspected, not another FailureLens implementation.

### 3.3 Automated test repositories

Git integration tests create temporary repositories and clean them up.

They do not require the manually created test repository.

### 3.4 Python environment

Project virtual environment:

    .venv

Use:

    .\.venv\Scripts\python.exe

When the terminal is inside backend, use:

    ..\.venv\Scripts\python.exe

### 3.5 Graphify installation correction

The root requirements file originally used:

    graphify>=0.9.0

Installation failed.

It was changed to:

    graphifyy>=0.9.0

Observed installed version:

    graphifyy 0.9.129

Python imports still use graphify.

This enabled small graph-generation checks. It does not establish compatibility with every engine feature.

The correction should be coordinated with P4.

## 4. Implementation Files

| File | Purpose |
|---|---|
| src/change_analysis/__init__.py | Python package marker |
| src/change_analysis/git_reader.py | Git collection and integrated comparisons |
| src/change_analysis/file_classifier.py | Path-based file classification |
| src/change_analysis/component_mapper.py | Declared ownership mapping and validation |
| src/change_analysis/config_reader.py | Supported configuration extraction |
| src/change_analysis/dependency_reader.py | Supported dependency extraction and comparison |
| src/change_analysis/export_bundle.py | Backend bundle generation |
| examples/p3_component_map.json | Normal ownership example |
| examples/p3_component_map_ambiguous.json | Conflicting ownership example |
| examples/p3_change_collection_example.json | Code/configuration collector example |
| examples/p3_dependency_change_example.json | Dependency collector example |
| examples/p3_analysis_bundle_example.json | Offline bundle with placeholder project ID |
| examples/p3_analysis_bundle_local.json | Local bundle using the actual test-project ID |
| examples/README_P3.md | Explanation for teammates |
| docs/P3_CHANGE_ANALYSIS.md | This document |
| docs/P3_INTEGRATION_GUIDE.md | Integration handoff guide |

Local bundle IDs identify records in this laptop’s database. They are not portable project IDs for other teammates.

## 5. Test Files

| File | Area | Tests |
|---|---|---:|
| tests/test_p3_config_reader.py | Configuration comparison | 3 |
| tests/test_p3_component_mapper.py | Ownership matching | 4 |
| tests/test_p3_component_map_validation.py | Invalid-map rejection | 4 |
| tests/test_p3_dependency_reader.py | Dependency parsing/comparison | 5 |
| tests/test_p3_git_reader.py | Git integration | 3 |
| tests/test_p3_git_special_files.py | Rename and binary handling | 2 |
| tests/test_p3_export_bundle.py | Bundle generation | 6 |
| Total | | 27 |

## 6. Collector Inputs

### 6.1 Repository root

The path must identify the application repository root.

The collector checks this because Git may otherwise use a repository in a parent folder.

The folder must exist on the machine running the collector.

### 6.2 Base and head commits

- Base: older version.
- Head: newer version.

Full commit IDs and Git references are accepted.

They are resolved to verified full commit IDs.

### 6.3 Optional ownership map

A JSON file declares exact-file and folder ownership.

This map does not establish dependency relationships.

## 7. Collector Output

### 7.1 Repository information

Without a comparison:

- repository_path
- head_commit
- commit_message
- committed_at

committed_at is the Git committer timestamp.

### 7.2 Comparison output

With base and head:

- repository_path
- base_commit
- head_commit
- changed_files
- changed_file_count
- component_map_version

The CLI adds a top-level status.

### 7.3 Per-file output

| Field | Meaning |
|---|---|
| path | Reported path; destination for a rename |
| old_path | Previous path for a detected rename or copy |
| status | Readable change type |
| git_status | Original Git status |
| lines_added | Added count, or null for binary content |
| lines_deleted | Deleted count, or null for binary content |
| is_binary | Whether Git reports binary line counts |
| old_changed_lines | Changed locations in the older version |
| new_changed_lines | Changed locations in the newer version |
| line_location_note | Explanation for special cases |
| classification | Reported-path categories and reasons |
| old_path_classification | Previous-path classification |
| component_mapping | Reported-path ownership |
| old_path_component_mapping | Previous-path ownership |
| configuration_comparison | Supported configuration observations |
| dependency_comparison | Supported dependency observations |

### 7.4 Integrated comparison statuses

| Status | Meaning |
|---|---|
| not_applicable | File is outside the relevant category |
| unsupported | Relevant case is outside current support |
| error | Reading or comparison failed |
| compared | Supported comparison completed |

compared does not mean all values are known or the application is safe.

## 8. File Classification

Method:

    path_rules_v1

Classification uses paths and filenames.

| Category | Example |
|---|---|
| code | checkout/service.py |
| configuration | settings.py |
| dependency | requirements.txt |
| database | migrations/003_add_status.sql |
| api | openapi.yaml |
| infrastructure | compose.yaml |
| test | tests/test_checkout.py |
| documentation | README.md |
| other | sample.bin |

A file may have multiple categories.

Examples:
- settings.py: code and configuration.
- openapi.yaml: configuration and API.
- compose.yaml: configuration and infrastructure.
- tests/test_checkout.py: code and test.

Classification does not interpret database operations, infrastructure changes or breaking API changes.

## 9. Declared Component Mapping

### 9.1 Purpose

Connect paths to explicitly declared components.

Example:

    settings.py → Checkout
    payment.py → Payment

Ownership is not dependency impact.

### 9.2 Example map

File:

    examples/p3_component_map.json

```json
{
  "map_version": "demo_components_v1",
  "components": [
    {
      "id": "checkout",
      "name": "Checkout",
      "path_prefixes": ["checkout/"],
      "files": ["settings.py"]
    },
    {
      "id": "payment",
      "name": "Payment",
      "path_prefixes": ["payment/"],
      "files": ["payment.py", "payment gateway.py"]
    }
  ]
}
```

This map belongs to the original test fixture. It does not automatically cover later test files.

### 9.3 Matching

- Exact-file rules match declared paths.
- Folder rules match files within declared folders.
- Multiple rules for one component produce one match.
- Different matching components produce ambiguity.
- checkout/ does not match checkout_backup/.

### 9.4 Statuses

| Status | Meaning |
|---|---|
| mapped | One owner |
| unmapped | No declared owner |
| ambiguous | Multiple declared owners |

Warnings preserve uncertainty.

### 9.5 Validation

The loader checks:

- Top-level object.
- map_version string.
- components list.
- Component objects.
- Non-empty id and name.
- Unique component IDs.
- Rule fields containing lists of strings.
- Supported repository-relative paths.

Validation is not exhaustive.

For example, the current loader does not explicitly reject an empty map_version string.

### 9.6 Renames

Both paths use the same supplied map.

Historical ownership is not reconstructed.

## 10. Configuration Comparison

### 10.1 Supported observations

Settings:

- PAYMENT_TIMEOUT
- RETRIES

Method:

    python_numeric_literals_v1

Supports approved top-level numeric assignments and annotated assignments.

Accepted values:
- Non-negative integers.
- Non-negative finite floating-point numbers.

Booleans are excluded.

### 10.2 Statuses

Value statuses:
- known
- not_declared
- unsupported

Comparison statuses:
- changed
- unchanged
- unresolved

Unknown values use null.

### 10.3 Integrated eligibility

- Modified file.
- Non-binary.
- Exact filename settings.py or config.py.
- Same path in both commits.

### 10.4 Limits

The reader does not execute configuration code or resolve imports, environment lookups, functions, computed expressions or runtime overrides.

Source declarations are not verified runtime settings.

## 11. Dependency Comparison

### 11.1 Supported format

Method:

    requirements_exact_numeric_pins_v1

Example:

```text
requests==2.32.0
urllib3==2.0.7
```

### 11.2 Behavior

- Skips blank lines and full-line comments.
- Handles a leading UTF-8 marker.
- Normalizes package names.
- Reports unsupported lines.
- Marks repeated supported declarations as ambiguous.
- Does not install packages.

### 11.3 Statuses

Package statuses:
- known
- ambiguous
- not_extracted

Comparison statuses:
- changed
- unchanged
- unresolved

not_extracted does not prove removal.

### 11.4 Coverage

- supported_subset: no non-comment lines rejected by the limited parser.
- partial: at least one unsupported line.

Coverage does not prove completeness or installability.

### 11.5 Integrated eligibility

- Dependency classification.
- Modified file.
- Non-binary.
- Exact filename requirements.txt.
- Same path in both commits.

### 11.6 Limits

Ranges, extras, markers, URLs, editable installs, included files, hashes, inline comments and non-numeric version forms are outside current support.

Version strings are compared directly.

The reader does not assess installed versions, compatibility, vulnerabilities or failure risk.

## 12. Git Special Cases

### 12.1 Added files

May have new changed lines and no old changed lines.

Detailed configuration/dependency comparison currently excludes added files.

### 12.2 Deleted files

May have old changed lines and no new changed lines.

Later dependency integration needs an old-version graph or file-level fallback for deleted code.

### 12.3 Renamed files

Preserve old and destination paths.

Identical content can produce R100 with zero line changes.

### 12.4 Binary files

Counts and line locations remain null.

Null is not zero.

### 12.5 Identical commits

Return an empty list and zero count.

### 12.6 Working-directory changes

Uncommitted changes are not currently collected.

## 13. Backend Bundle Exporter

### 13.1 Purpose

Convert saved collector CLI output into the structure accepted by:

    POST /api/v1/analyses

The exporter writes JSON only.

It does not contact the API or database.

### 13.2 Inputs

- Successful collector JSON.
- Project UUID.
- Optional component map.
- Output filename.

### 13.3 Exported fields

| Backend field | Exporter behavior |
|---|---|
| project_id | Supplied UUID |
| change_set.base_commit | Collector base |
| change_set.head_commit | Collector head |
| change_set.changed_files | Preserved collector records |
| change_set.change_kind | collected_git_changes |
| change_set.diff_details | Configuration/dependency observations and selection scope |
| snapshot.commit_id | Collector head |
| snapshot.config | Empty dictionary |
| snapshot.missing_fields | full_effective_runtime_configuration |
| components | Declared map components, if supplied |
| relationships | Empty |
| affected_component_names | Unambiguous declared changed-path owners |
| reasons | Factual collected-file count |
| warnings | Collection and export limitations |
| hypotheses | Empty |

### 13.4 Partial snapshot

snapshot.config remains empty because P3 has not collected the full effective runtime configuration.

Extracted configuration observations are preserved under change_set and its file records.

An empty config dictionary must not be presented as proof that the application has no configuration.

### 13.5 Component export

path_mapping preserves:

- declared_component_id
- path_prefixes
- files
- map_version
- provenance

The exporter rejects duplicate normalized component names within the supplied map.

### 13.6 Consistency checks

When a map is supplied:

- Its version must match collector output.
- Ownership is recomputed for current and previous paths.
- Recomputed mappings must match saved mappings.

This avoids relying on a version label alone.

### 13.7 Ambiguous ownership

Ambiguous components are not selected as changed-path owners.

The warning remains visible.

### 13.8 Meaning of affected_component_names

Currently represents declared owners of changed paths only.

It is not a calculated dependency blast radius.

This limitation is recorded in warnings and diff_details.

The team should keep that distinction in the frontend.

### 13.9 Exporter validation limits

The exporter does not fully validate arbitrary input JSON.

The backend schema supplies additional request validation.

Neither exporter validation nor request-schema validation proves that a project ID exists in the database.

## 14. Main Commands

Run from:

    C:\Users\pc\FailureLens

### 14.1 Collect changes

    .\.venv\Scripts\python.exe -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base HEAD~1 --head HEAD

### 14.2 Collect configuration fixture

    .\.venv\Scripts\python.exe -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base a55c3cce927ca807f46613139629dba6f5b131a6 --head f2aa42c4c01af0204ed1c4dd463c74da6312cd59 --component-map examples/p3_component_map.json

### 14.3 Collect dependency fixture

    .\.venv\Scripts\python.exe -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base 420f1aa --head 94939df

### 14.4 Export offline example

    .\.venv\Scripts\python.exe -m src.change_analysis.export_bundle --input examples/p3_change_collection_example.json --project-id 11111111-1111-4111-8111-111111111111 --component-map examples/p3_component_map.json --output examples/p3_analysis_bundle_example.json

The UUID above is an offline placeholder.

### 14.5 Export with a real project ID

    .\.venv\Scripts\python.exe -m src.change_analysis.export_bundle --input examples/p3_change_collection_example.json --project-id YOUR_REAL_PROJECT_ID --component-map examples/p3_component_map.json --output examples/p3_analysis_bundle_local.json

Replace YOUR_REAL_PROJECT_ID with the ID returned by the local API.

### 14.6 Run P3 tests

    .\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_p3_*.py" -v

## 15. Automated Verification

### 15.1 Configuration: 3 tests

- Numeric change detected.
- Dynamic value unresolved.
- Missing declaration remains unknown.

### 15.2 Ownership matching: 4 tests

- Folder ownership.
- Unmapped path.
- Ambiguous ownership.
- Folder-boundary separation.

### 15.3 Map validation: 4 tests

Rejects:
- Duplicate IDs.
- Missing name.
- Incorrect files-field type.
- Parent-directory path.

### 15.4 Dependencies: 5 tests

- Changed version.
- Unchanged version.
- Unsupported range.
- Duplicate normalized names.
- Missing declaration.

### 15.5 Git integration: 3 tests

- Configuration with and without map.
- Dependencies with and without map.
- Identical commits.

Uses temporary repositories.

### 15.6 Special files: 2 tests

- Identical-content rename preserves paths, status and zero counts.
- Binary counts and locations remain null.

Uses temporary repositories.

### 15.7 Exporter: 6 tests

- Preserves observations and declared ownership without changing input.
- No component links without a map.
- Rejects mismatched map version.
- Rejects changed ownership under the same version.
- Does not select ambiguous owners.
- Rejects invalid project UUID.

### 15.8 Latest observed result

    Ran 27 tests in 9.010s

    OK

All 27 passed in .venv.

These are P3 tests, not P2’s complete backend suite.

### 15.9 Coverage gaps

Not exhaustively tested:
- All malformed collector inputs.
- All invalid map forms.
- All classification rules.
- Unsupported configuration/dependency change types.
- Deleted-file line locations.
- All CLI error paths.
- Exporter backend-schema compatibility as an automated test.
- Complete end-to-end orchestration.

## 16. Manual Collector Verification

### 16.1 Historical FailureLens commit check

Observed at the time:

    74fa0ba3e4977d34ae2adac5912c6d1c1b9d6f82

Message:

    chore: remove odysseus configuration and mockup files

This is historical, not the current project HEAD.

### 16.2 Deleted-file example

Compared:

    4326a3ac55a5c2704e4fccd6514fa7e6fa2ee1e7
    →
    74fa0ba3e4977d34ae2adac5912c6d1c1b9d6f82

| File | Added | Deleted |
|---|---:|---:|
| .odysseusignore | 0 | 15 |
| .odysseusrules | 0 | 15 |
| failurelens_sidebar_mockup.html | 0 | 637 |

Passed at that implementation stage.

### 16.3 Added and modified example

Compared:

    a55c3cce927ca807f46613139629dba6f5b131a6
    →
    f2aa42c4c01af0204ed1c4dd463c74da6312cd59

| File | Status | Added | Deleted |
|---|---|---:|---:|
| payment.py | added | 2 | 0 |
| settings.py | modified | 1 | 1 |

Observed expected changed-line locations and ownership.

### 16.4 Configuration example

- PAYMENT_TIMEOUT: 5 → 1, changed.
- RETRIES: 2 → 2, unchanged.

Passed standalone and integrated.

### 16.5 Dependency example

Compared:

    420f1aa8d4d8d4e7976a3af91b7e63865e9f8f85
    →
    94939dfeb1d5d5d7adeb2c101e98b9f8d85477f6

- requests: 2.31.0 → 2.32.0, changed.
- urllib3: 2.0.7 → 2.0.7, unchanged.

Passed standalone and integrated.

### 16.6 Rename and binary example

Compared:

    f2aa42c4c01af0204ed1c4dd463c74da6312cd59
    →
    41cbe622b8758e9e6df555ca048a453b24e74257

Verified:
- payment.py renamed to payment gateway.py.
- R100 and readable renamed status.
- Zero line changes.
- Both paths mapped to Payment.
- sample.bin reported as binary.
- Null binary counts and locations.
- Two changed files returned.

Rechecked after collector repairs.

## 17. Backend Request-Schema Verification

P2’s backend was merged from origin/main into nour.

The generated bundle was validated using:

    app.schemas.AnalysisBundleCreate

Validation used a process-local in-memory SQLite URL to allow schema imports without requiring PostgreSQL for that check.

No tables or database persistence were tested during the schema-only check.

Observed:
- Schema validation passed.
- Two changed files.
- Components Checkout and Payment.
- Changed-path owners Checkout and Payment.
- Zero relationships.

The placeholder project UUID passed type validation but was not a database reference.

## 18. Local PostgreSQL Setup

### 18.1 Observed service

    postgresql-x64-16

Status:

    Running

Local server:

    127.0.0.1:5432

### 18.2 Application database

Created:

    failurelens

Existing unrelated databases were left unchanged.

### 18.3 Backend configuration

Local file:

    backend/.env

DATABASE_URL points to the local failurelens database.

Do not commit this file or include its password in documentation.

Any temporary authentication rule used during local access recovery must be removed after recovery.

### 18.4 Migration

From backend:

    ..\.venv\Scripts\python.exe -m alembic upgrade head

Observed:

    Running upgrade -> 20261212_0001, Initial FailureLens schema

Then:

    ..\.venv\Scripts\python.exe -m alembic current

Observed:

    20261212_0001 (head)

Result: Migration applied successfully to the configured PostgreSQL database.

### 18.5 API startup

From backend:

    ..\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

Observed:

    Application startup complete.

Swagger UI:

    http://127.0.0.1:8000/docs

## 19. Local Save-and-Read Integration

### 19.1 Test scope

This is a local integration example using real collector output from the small test repository.

It is not a production incident or a complete FailureLens workflow.

### 19.2 Project creation

Created through:

    POST /api/v1/projects

Request:

```json
{
  "name": "P3 Collector Integration Test",
  "repo_url": "file:///C:/Users/pc/P3-collector-test"
}
```

Returned project ID:

    14ce0d21-9ac0-45a5-9944-a152860c1c55

These IDs apply only to the observed local database.

### 19.3 Bundle generation

Generated:

    examples/p3_analysis_bundle_local.json

Used the real project ID and the example ownership map.

### 19.4 Analysis submission

Submitted once through:

    POST /api/v1/analyses

Returned IDs:

| Record | ID |
|---|---|
| Analysis | 15235296-038d-4c57-b96a-b89e1004c389 |
| Project | 14ce0d21-9ac0-45a5-9944-a152860c1c55 |
| Change set | f00c7d84-4b00-46a8-b7b8-fe7c11efe582 |
| Snapshot | 3474f2ce-1704-4ecd-a298-ea86c37cc735 |

Returned components:

| Component | ID |
|---|---|
| Checkout | 71324bff-a757-48e3-93af-44694107a470 |
| Payment | 88c026c7-559e-4b1c-bcd2-b0faa64ab029 |

The response included:
- Both changed-file records.
- Supported timeout observations.
- Declared ownership.
- Partial-snapshot warnings.
- Empty relationships.
- Empty hypotheses.

### 19.5 Separate read request

Retrieved through:

    GET /api/v1/analyses/15235296-038d-4c57-b96a-b89e1004c389

PowerShell:

```powershell
$savedAnalysis = Invoke-RestMethod -Method Get -Uri "http://127.0.0.1:8000/api/v1/analyses/15235296-038d-4c57-b96a-b89e1004c389"

$savedAnalysis.change_set.changed_files |
    Format-Table path, status -AutoSize

$savedAnalysis.components |
    Format-Table name -AutoSize
```

Observed:

```text
path         status
----         ------
payment.py   added
settings.py  modified
```

```text
name
----
Checkout
Payment
```

Analysis, project and snapshot IDs matched the POST response.

### 19.6 Result

Save-and-read integration passed for this fixture.

This verifies that the exported collector data was accepted and could be retrieved through the running backend.

### 19.7 Limits

Not verified by this P3 exercise:
- Persistence across a backend restart.
- Full backend automated suite.
- Automatic UI-to-collector orchestration.
- Complete runtime snapshots.
- Dependency relationships.
- Hypotheses.
- Staging experiments.
- Model A predictions.
- Production behavior.

P2’s separately reported backend tests are not counted as tests performed by P3.

## 20. API Use and Duplicate Submissions

The exporter does not submit requests automatically.

The local test used PowerShell to submit the generated file.

Avoid repeating POST /analyses merely to inspect an existing result.

Use GET with the returned analysis ID.

Repeated POST behavior and idempotency have not been evaluated by P3.

## 21. Graph Engine Exploration

### 21.1 Purpose

A limited setup check was performed to understand the eventual handoff.

P4 retains ownership of engine repairs.

### 21.2 Existing interface

Inspected:
- FailureLensGraphAdapter.load_digraph
- calculate_blast_radius
- CLI init and affected commands

load_digraph loads a graph.

init builds a graph from current on-disk files and writes generated output.

### 21.3 Observed results

Initial graph:
- 3 nodes.
- 1 containment edge.

Later caller example:
- checkout_service.py calls payment_service.py functionality.
- Rebuilt graph had 7 nodes and 6 edges.

These counts do not represent services or possible failures.

### 21.4 Incomplete integration

The collector is not connected to the engine.

The affected-command result was not verified in this conversation.

### 21.5 Issues for P4

The inspected code raised questions about:
- Per-file fallback for unmatched changed files.
- Approximate symbol spans.
- Graph-to-commit matching.
- Heuristic coupling scores.
- Guessed service labels.
- Separation of graph labels from declared ownership.

These are review findings, not completed repairs.

## 22. Bugs Found and Fixed

| Issue | Fix and verification |
|---|---|
| Configuration inside no-map branch | Moved outside conditional; mapped/unmapped tests pass |
| Missing changed_files append | Restored one append per file; integration tests pass |
| Status assigned only to normal paths | Moved outside path conditional; rename test passes |
| Incorrect Graphify installation name | Changed to graphifyy; small graph generation succeeded |
| Extra docs/docs directory | Intended integration guide moved to docs; its path was previously confirmed in Git status |

## 23. Remaining Work

### 23.1 Model A input agreement

Required from P5:
- Full feature list.
- Exact calculations.
- Missing-value rules.
- Prediction unit: one commit or a range.
- Which values P3 supplies.
- feature_schema.json if available.

Do not approximate training features or replace unavailable history with zero.

### 23.2 Dependency-analysis connection

Agree with P4 on:
- Callable interface.
- Repository and graph version matching.
- Old/new line handling.
- Deleted and renamed files.
- Unsupported or unmatched cases.

Then implement the P3 connector.

### 23.3 Backend integration improvements

Still needed:
- Automated exporter-to-backend schema contract test.
- Agreed snapshot representation for partial source observations.
- Clear frontend wording for changed owners versus dependency impact.
- End-to-end orchestration beyond manual commands.
- Agreement on duplicate submission behavior.

### 23.4 Detailed change scope

The team should decide which formats the demo needs.

Current database, infrastructure and API support is classification only.

Do not assume complete parsers for every format are required.

### 23.5 Documentation and checkpoints

- Update examples/README_P3.md with exporter usage and current test count.
- Update the integration guide with the verified backend handoff.
- Check Git status before committing.
- Keep .env, .venv and generated private/local output out of unintended commits.
- Confirm later exporter changes are committed and pushed.

## 24. Accuracy Rules

- Changed does not automatically mean risky.
- Source declarations are not runtime values.
- Categories are not semantic explanations.
- Ownership is not dependency impact.
- Unknown owners must not be invented.
- Ambiguous owners must remain visible.
- Unsupported values must not be guessed.
- Missing values must not become zero.
- Binary counts must not become zero.
- Missing extraction does not prove package removal.
- Version differences do not prove incompatibility.
- Parser coverage does not prove safety.
- Static relationships do not prove failure propagation.
- Request-schema validity does not prove database references exist.
- Passing tests supports only exercised behavior.
- Successful local integration does not mean the whole platform is complete.

## 25. Progress Checklist

### Completed

- [x] Read repository and commit information.
- [x] Validate repository roots.
- [x] Resolve commit references.
- [x] Collect changed files.
- [x] Collect line counts and locations.
- [x] Classify paths.
- [x] Load declared ownership maps.
- [x] Preserve mapped, unmapped and ambiguous ownership.
- [x] Compare supported configuration declarations.
- [x] Compare supported dependency declarations.
- [x] Integrate both comparisons into the collector.
- [x] Verify both with and without ownership maps.
- [x] Test identical commits.
- [x] Test invalid ownership maps.
- [x] Test identical-content renames and binary files.
- [x] Save representative examples.
- [x] Create local .venv.
- [x] Merge P2 backend into nour.
- [x] Implement initial bundle exporter.
- [x] Export declared components.
- [x] Preserve ownership consistency checks.
- [x] Add six exporter tests.
- [x] Run all 27 P3 tests successfully.
- [x] Validate an example against P2 request schema.
- [x] Create local failurelens PostgreSQL database.
- [x] Apply migration 20261212_0001.
- [x] Start backend.
- [x] Create real local API project.
- [x] Submit collector bundle.
- [x] Retrieve analysis through separate GET.
- [x] Verify returned files and components.

### Pending

- [ ] Update companion README and integration guide.
- [ ] Commit and push latest exporter/integration checkpoint.
- [ ] Add automated backend-schema contract verification.
- [ ] Agree on partial snapshot representation.
- [ ] Receive P5 feature definitions.
- [ ] Implement assigned Model A features.
- [ ] Agree P4 engine interface.
- [ ] Implement dependency-analysis connection.
- [ ] Agree any additional detailed readers needed for the demo.
- [ ] Connect frontend-driven orchestration.
- [ ] Verify any additional persistence guarantees before claiming them.

## 26. Work Log

| Stage | Result |
|---|---|
| Git reader | Repository and change information collected |
| Classification | Categories and reasons returned |
| Ownership | Normal, unknown and ambiguous cases supported |
| Configuration | Supported observations integrated |
| Dependencies | Supported version comparisons integrated |
| Collector repairs | Append and status/conditional placement fixed |
| Initial tests | 9 passed |
| Dependency coverage | 15 passed |
| Validation coverage | 19 passed |
| Special-file coverage | 21 passed |
| Backend merge | P2 backend available on nour |
| Exporter | Bundle generation added |
| Schema check | Example accepted by AnalysisBundleCreate |
| Component export | Declared components and changed owners included |
| Exporter tests | Combined 27 passed |
| PostgreSQL | Database created and migration applied |
| Local API | Started successfully |
| Project creation | Real local project UUID returned |
| Analysis POST | Bundle accepted with record IDs |
| Analysis GET | Expected files and components retrieved |

## 27. Current Milestone

The following path has been verified manually:

    Git changes
    → collector JSON
    → exported backend bundle
    → POST /api/v1/analyses
    → GET /api/v1/analyses/{id}

This is a working local collector-to-backend integration for the tested fixture.

The next checkpoint is to document and save this work, then continue the agreed Model A and dependency-analysis handoffs.