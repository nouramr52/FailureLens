# P3 — Change Collection and Analysis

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

Configuration and dependency comparison are integrated into the main collector.

The collector reads repository information without changing application files, checking out commits or installing packages.

Graph generation is a separate engine operation. Unlike the collector, it writes generated output.

## 2. Person 3’s Responsibilities

Person 3 collects and describes changes for the other FailureLens components.

Responsibilities:

1. Read repository and commit information.
2. Compare two commits.
3. Collect changed files, counts and line locations.
4. Classify files using explicit path rules.
5. Map files to declared components.
6. Extract supported configuration changes.
7. Extract supported dependency-version changes.
8. Test and document the collector.
9. Prepare outputs for frontend and backend integration.
10. Implement assigned Model A feature extraction after agreeing on definitions with Person 5.
11. Connect collected changes to Person 4’s agreed dependency-analysis interface.

Person 3 does not own graph-engine repairs.

The current collector does not predict failures, generate hypotheses, run staging experiments or identify root causes.

## 3. Repository Layout

Two repositories have been used.

| Repository | Purpose |
|---|---|
| C:\Users\pc\FailureLens | Actual project containing the collector |
| C:\Users\pc\P3-collector-test | Separate application used for controlled manual examples |

The test repository contains deliberately simple changes with known expected results.

Automated integration tests create their own temporary repositories. They do not depend on the manually created test repository.

## 4. Inputs

### 4.1 Application repository

The path must point to the application repository root.

Example:

    C:\Users\pc\P3-collector-test

The collector checks the root because Git can otherwise use a repository in a parent directory.

The repository must exist on the machine running the collector.

### 4.2 Base and head commits

- Base: older committed version.
- Head: newer committed version.

Full commit IDs and references such as HEAD and HEAD~1 are accepted.

References are resolved to verified full commit IDs.

### 4.3 Optional component map

A JSON file declares which paths belong to which components.

Example:

    examples/p3_component_map.json

This is manually declared ownership, not an automatically discovered dependency graph.

### 4.4 Standalone dependency-reader inputs

The dependency reader accepts either:

- A local requirements file.
- A repository, two commits and a requirements.txt path.

For commit comparison, that path must exist in both commits.

## 5. Files

| File | Responsibility |
|---|---|
| src/change_analysis/__init__.py | Marks the directory as a Python package |
| src/change_analysis/git_reader.py | Reads Git changes and combines collector results |
| src/change_analysis/file_classifier.py | Classifies paths |
| src/change_analysis/component_mapper.py | Loads ownership rules and maps paths |
| src/change_analysis/config_reader.py | Compares supported Python configuration declarations |
| src/change_analysis/dependency_reader.py | Reads and compares supported dependency declarations |
| examples/p3_component_map.json | Normal example ownership map |
| examples/p3_component_map_ambiguous.json | Deliberately conflicting ownership map |
| examples/p3_change_collection_example.json | Saved code/configuration example |
| examples/p3_dependency_change_example.json | Saved dependency example |
| examples/README_P3.md | Explains the example outputs |
| tests/test_p3_config_reader.py | Configuration tests |
| tests/test_p3_component_mapper.py | Ownership-matching tests |
| tests/test_p3_component_map_validation.py | Invalid-map validation tests |
| tests/test_p3_dependency_reader.py | Dependency parsing and comparison tests |
| tests/test_p3_git_reader.py | Git collector integration tests |
| docs/P3_CHANGE_ANALYSIS.md | This document |

An integration guide was also drafted with the intended location:

    docs/P3_INTEGRATION_GUIDE.md

It was initially created inside docs/docs. Relocation instructions were provided, but its final location has not been confirmed in the shared output.

## 6. Python Environment

A virtual environment was created at:

    .venv

Use its interpreter for project commands:

    .\.venv\Scripts\python.exe

Activation is not required when using this explicit path.

### 6.1 Dependency installation issue

The root requirements file originally declared:

    graphify>=0.9.0

Installation failed.

The installation name was corrected to:

    graphifyy>=0.9.0

Observed installed version:

    graphifyy 0.9.129

Python imports use the name graphify.

This correction enabled installation and graph generation on the small test application.

It does not establish compatibility across every engine feature.

### 6.2 Team coordination

The requirements correction should be communicated to Person 4.

A shared exact-version or lock-file strategy remains a team decision.

The local .venv directory should not be committed.

## 7. Main Collector Output

Commands print JSON.

### 7.1 Repository information

Without a comparison:

- repository_path
- head_commit
- commit_message
- committed_at

committed_at is the Git committer timestamp.

### 7.2 Commit comparison

With base and head commits:

- repository_path
- base_commit
- head_commit
- changed_files
- changed_file_count
- component_map_version

The command-line wrapper adds a top-level status.

### 7.3 Changed-file fields

| Field | Meaning |
|---|---|
| path | Reported path; destination for a rename |
| old_path | Previous path for a detected rename or copy |
| status | Readable change type |
| git_status | Original Git status, such as M or R100 |
| lines_added | Added-line count, or null for binary files |
| lines_deleted | Deleted-line count, or null for binary files |
| is_binary | Whether Git reported binary line counts |
| old_changed_lines | Changed line numbers in the older version |
| new_changed_lines | Changed line numbers in the newer version |
| line_location_note | Explanation of special line-location cases |
| classification | Classification of the reported path |
| old_path_classification | Classification of the previous path |
| component_mapping | Declared ownership, if a map was supplied |
| old_path_component_mapping | Declared ownership of the previous path |
| configuration_comparison | Supported configuration comparison |
| dependency_comparison | Supported dependency comparison |

### 7.4 Integrated comparison statuses

| Status | Meaning |
|---|---|
| not_applicable | File is not classified in the relevant category |
| unsupported | Relevant file is outside current support |
| error | Reading or comparison failed |
| compared | Supported comparison completed |

compared does not mean every extracted value is known.

It does not mean the change is safe or unsafe.

## 8. Main Functions

### 8.1 run_git

Runs a Git command in the supplied repository.

Returns output or raises a readable error.

Uses an argument list rather than a shell command string.

### 8.2 get_repository_info

Checks:

- Folder existence.
- Git repository recognition.
- Correct repository root.
- Existing HEAD commit.

Reads the HEAD commit ID, subject and committer timestamp.

### 8.3 resolve_commit

Converts a reference into a verified full commit ID.

### 8.4 get_line_counts

Reads added and deleted line counts.

Handles detected rename paths and binary markers.

### 8.5 get_changed_line_numbers

Reads changed line ranges from a zero-context diff.

Keeps old-version and new-version locations separate.

### 8.6 get_changed_files

Combines:

- Paths and statuses.
- Line counts and locations.
- Classification.
- Optional ownership.
- Configuration comparisons.
- Dependency comparisons.

Adds each completed record to changed_files once.

### 8.7 classify_file

Applies path and filename rules.

Returns categories, reasons and method version.

### 8.8 normalize_path

Normalizes separators while preserving case.

Rejects paths containing:

- An empty path.
- A leading slash.
- A colon.
- A parent-directory segment such as ..

This is limited path validation, not a complete filesystem-access policy.

### 8.9 load_component_map

Reads JSON and validates the supported ownership-map structure.

### 8.10 map_file_to_component

Matches exact-file and folder-prefix rules.

Reports mapped, unmapped or ambiguous ownership.

### 8.11 compare_settings

Compares supported declarations in two Python source strings.

Does not execute configuration code.

### 8.12 get_configuration_comparison

Determines whether the changed file supports configuration comparison.

Reads both committed versions and calls compare_settings.

Runs independently of ownership mapping.

### 8.13 normalize_package_name

Converts package names to lowercase and replaces runs of hyphens, underscores or dots with one hyphen.

### 8.14 parse_requirements

Extracts supported numeric exact pins.

Reports packages, duplicate ambiguity, unsupported lines and coverage.

Does not install packages.

### 8.15 compare_requirements

Compares supported declarations from two source strings.

Reports changed, unchanged or unresolved.

### 8.16 get_dependency_comparison

Checks eligibility, reads both committed requirements files and calls compare_requirements.

Runs independently of ownership mapping.

## 9. Commands

Run from:

    C:\Users\pc\FailureLens

### 9.1 Repository information

    .\.venv\Scripts\python.exe -m src.change_analysis.git_reader .

### 9.2 Latest two commits

    .\.venv\Scripts\python.exe -m src.change_analysis.git_reader . --base HEAD~1 --head HEAD

Both --base and --head are required together.

### 9.3 Another application repository

    .\.venv\Scripts\python.exe -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base HEAD~1 --head HEAD

### 9.4 Configuration fixture with ownership

    .\.venv\Scripts\python.exe -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base a55c3cce927ca807f46613139629dba6f5b131a6 --head f2aa42c4c01af0204ed1c4dd463c74da6312cd59 --component-map examples/p3_component_map.json

### 9.5 Classification

    .\.venv\Scripts\python.exe -m src.change_analysis.file_classifier checkout/service.py checkout/settings.py requirements.txt migrations/003_add_status.sql openapi.yaml compose.yaml tests/test_checkout.py README.md sample.bin

### 9.6 Ownership

    .\.venv\Scripts\python.exe -m src.change_analysis.component_mapper --map examples/p3_component_map.json checkout/settings.py payment/service.py settings.py "payment gateway.py" README.md

### 9.7 Ambiguous ownership

    .\.venv\Scripts\python.exe -m src.change_analysis.component_mapper --map examples/p3_component_map_ambiguous.json settings.py

### 9.8 Configuration reader

    .\.venv\Scripts\python.exe -m src.change_analysis.config_reader "C:\Users\pc\P3-collector-test" --base a55c3cce927ca807f46613139629dba6f5b131a6 --head f2aa42c4c01af0204ed1c4dd463c74da6312cd59 --file settings.py

### 9.9 Local requirements parsing

    .\.venv\Scripts\python.exe -m src.change_analysis.dependency_reader "C:\Users\pc\P3-collector-test\requirements.txt"

### 9.10 Standalone committed requirements comparison

    .\.venv\Scripts\python.exe -m src.change_analysis.dependency_reader "C:\Users\pc\P3-collector-test" --base 420f1aa --head 94939df --file requirements.txt

--base, --head and --file must be supplied together.

### 9.11 Integrated dependency comparison

    .\.venv\Scripts\python.exe -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base 420f1aa --head 94939df

### 9.12 Rename and binary fixture

    .\.venv\Scripts\python.exe -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base f2aa42c4c01af0204ed1c4dd463c74da6312cd59 --head 41cbe622b8758e9e6df555ca048a453b24e74257 --component-map examples/p3_component_map.json

### 9.13 Automated tests

    .\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_p3_*.py" -v

Git integration tests also require Git.

## 10. File Classification

Method:

    path_rules_v1

Classification uses paths and filenames, not semantic understanding.

### 10.1 Categories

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

### 10.2 Multiple categories

Examples:

- settings.py: code and configuration.
- openapi.yaml: configuration and API.
- compose.yaml: configuration and infrastructure.
- tests/test_checkout.py: code and test.

### 10.3 Limits

Classification does not establish the detailed operation.

Currently:

- Database migration operations are not interpreted.
- Infrastructure settings are not compared.
- Breaking API changes are not detected.
- Detailed dependency interpretation uses the limited requirements reader.

## 11. Declared Component Mapping

### 11.1 Purpose

Connect paths to declared components.

Example:

    settings.py → Checkout
    payment.py → Payment

Ownership is not dependency impact.

### 11.2 Normal example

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

This is a fixture-specific map, not a complete map of all later test files.

### 11.3 Matching behavior

- Exact-file rules match declared paths.
- Folder-prefix rules match paths inside declared folders.
- Multiple rules for one component produce one component match.
- Different matching components produce ambiguity.
- Similar folder names do not match accidentally.

Example:

    checkout/service.py → matches checkout/
    checkout_backup/service.py → does not match checkout/

### 11.4 Statuses

| Status | Meaning |
|---|---|
| mapped | Exactly one component matches |
| unmapped | No declared component matches |
| ambiguous | More than one component matches |

Results include matching rules, map version, declared provenance and warnings.

### 11.5 Ambiguous example

File:

    examples/p3_component_map_ambiguous.json

Both Checkout and Payment deliberately claim settings.py.

Expected:

- ambiguous status.
- Both owners visible.
- Clarification warning.
- No silently selected owner.

Command success does not mean ownership was resolved.

### 11.6 Map validation

The current loader checks:

- Top-level JSON object.
- map_version is a string.
- components is a list.
- Each component is an object.
- Non-empty string id and name.
- Unique component IDs.
- Rule fields are lists of strings.
- Rule paths pass normalize_path.

Current validation is not exhaustive.

For example, an empty map_version string is not explicitly rejected by the current code.

### 11.7 Renames

Previous and destination paths use the same supplied map.

Historical ownership is not reconstructed.

### 11.8 No map

Ownership fields and component_map_version are null.

Configuration and dependency comparisons still run.

## 12. Configuration Comparison

### 12.1 Purpose

Describe supported changes such as:

    PAYMENT_TIMEOUT: 5 → 1

This is a source-level observation, not verified runtime configuration.

### 12.2 Support

Settings:

- PAYMENT_TIMEOUT
- RETRIES

Method:

    python_numeric_literals_v1

Uses Python’s syntax tree.

Supports approved direct top-level assignments and annotated assignments with:

- Non-negative integers.
- Non-negative finite floating-point numbers.

Booleans are not accepted as numeric values.

### 12.3 Value statuses

| Status | Meaning |
|---|---|
| known | Supported literal extracted |
| not_declared | No supported declaration found |
| unsupported | Declaration exists but expression/value is unsupported |

Unknown values are null.

### 12.4 Comparison statuses

| Status | Meaning |
|---|---|
| changed | Both known and different |
| unchanged | Both known and equal |
| unresolved | At least one side unknown |

### 12.5 Integrated eligibility

- Modified file.
- Non-binary content.
- Exact filename settings.py or config.py.
- Same path available in both commits.

### 12.6 Limits

Does not execute code or resolve imports, environment variables, function calls, computed expressions, conditional assignments or runtime overrides.

It does not implement complete Python execution semantics.

## 13. Dependency Comparison

### 13.1 Purpose

Describe declared-version changes such as:

    requests: 2.31.0 → 2.32.0

Does not establish installed versions or failure risk.

### 13.2 Availability

Works standalone and through the main collector.

### 13.3 Supported format

Method:

    requirements_exact_numeric_pins_v1

Example:

```text
requests==2.32.0
urllib3==2.0.7
```

This is a limited exact numeric pin parser.

### 13.4 Parsing behavior

- Skips blank lines and full-line comments.
- Handles a leading UTF-8 marker.
- Normalizes extracted names.
- Reports unsupported line numbers.
- Marks repeated supported declarations as ambiguous.
- Does not install packages.

### 13.5 Package statuses

| Status | Meaning |
|---|---|
| known | Supported pin extracted |
| ambiguous | Repeated supported declarations for normalized name |
| not_extracted | No supported declaration extracted from that side |

not_extracted does not prove package absence or removal.

### 13.6 Comparison statuses

- changed: known version strings differ.
- unchanged: known version strings match.
- unresolved: at least one side is not known.

No semantic version ordering or equivalence is calculated.

### 13.7 Unsupported syntax

Example:

```text
Old: requests==2.31.0
New: requests>=2.31.0
```

The new declaration is unsupported.

The comparison remains unresolved.

Packages appearing only in unsupported syntax may not appear in the comparison list.

### 13.8 Coverage

| Value | Meaning |
|---|---|
| supported_subset | No non-comment lines rejected by the limited parser |
| partial | At least one unsupported line |

Coverage does not establish completeness, installability or safety.

Duplicate ambiguity can exist even with supported_subset coverage.

### 13.9 Integrated eligibility

- Dependency classification.
- Modified file.
- Non-binary content.
- Exact filename requirements.txt.
- Same path in both commits.

Added, deleted and renamed manifests are currently unsupported for detailed comparison.

### 13.10 Limits

Does not fully support ranges, extras, markers, URLs, editable installs, included files, hashes, inline comments or non-numeric version forms.

Does not check resolved dependencies, installed versions, compatibility, vulnerabilities or failure causation.

Known extracted pins remain partial observations when unsupported syntax exists.

## 14. Git Interpretation Rules

### 14.1 Added files

Can have new changed lines and no old changed lines.

Detailed configuration/dependency comparison currently excludes added files.

### 14.2 Deleted files

Can have old changed lines and no new changed lines.

Deleted code requires an old-version graph or file-level fallback for later impact analysis.

### 14.3 Renamed files

Preserve old and destination paths.

Identical content can have zero added/deleted lines.

Status is assigned for all parsed change types.

### 14.4 Binary files

Counts and line locations are null, not zero.

### 14.5 Identical commits

Return an empty list and zero count.

### 14.6 Committed versions

Uncommitted changes are not currently collected.

## 15. Manual Verification

### 15.1 Historical repository information

Repository:

    C:\Users\pc\FailureLens

Observed HEAD at the time:

    74fa0ba3e4977d34ae2adac5912c6d1c1b9d6f82

Message:

    chore: remove odysseus configuration and mockup files

Timestamp:

    2026-11-09T23:29:26+02:00

Result: Passed.

This is a historical record, not current HEAD.

### 15.2 Deleted-file fixture

Compared:

    4326a3ac55a5c2704e4fccd6514fa7e6fa2ee1e7
    →
    74fa0ba3e4977d34ae2adac5912c6d1c1b9d6f82

| File | Added | Deleted |
|---|---:|---:|
| .odysseusignore | 0 | 15 |
| .odysseusrules | 0 | 15 |
| failurelens_sidebar_mockup.html | 0 | 637 |

Result: Passed at that stage.

### 15.3 Added/modified fixture

Compared:

    a55c3cce927ca807f46613139629dba6f5b131a6
    →
    f2aa42c4c01af0204ed1c4dd463c74da6312cd59

| File | Status | Added | Deleted | Old lines | New lines |
|---|---|---:|---:|---|---|
| payment.py | added | 2 | 0 | none | 1, 2 |
| settings.py | modified | 1 | 1 | 1 | 1 |

Result: Passed.

### 15.4 Rename and binary recheck

Compared:

    f2aa42c4c01af0204ed1c4dd463c74da6312cd59
    →
    41cbe622b8758e9e6df555ca048a453b24e74257

Rechecked after dependency integration and collector repair.

Observed:

- payment.py renamed to payment gateway.py.
- Status renamed, Git status R100.
- Zero line changes.
- Both paths mapped to Payment.
- sample.bin reported as added and binary.
- Binary counts and locations null.
- Configuration/dependency comparisons not_applicable.
- Changed-file count two.

Result: Passed manually.

Automated rename/binary coverage is pending.

### 15.5 Identical commits

Empty list and zero count.

Passed manually and through an integration test.

### 15.6 Classification

Examples covered eight named categories plus other.

Multiple categories were observed where expected.

Passed for tested paths.

### 15.7 Ownership

Normal mapping, unmapped paths, rename mappings and ambiguity were checked.

Passed for tested examples.

### 15.8 Configuration

Observed:

| Setting | Old | New | Result |
|---|---:|---:|---|
| PAYMENT_TIMEOUT | 5 | 1 | changed |
| RETRIES | 2 | 2 | unchanged |

Passed standalone and integrated.

Mapped and unmapped runs returned identical configuration comparisons.

### 15.9 Standalone dependency comparison

Compared:

    420f1aa8d4d8d4e7976a3af91b7e63865e9f8f85
    →
    94939dfeb1d5d5d7adeb2c101e98b9f8d85477f6

Observed:

| Package | Old | New | Result |
|---|---|---|---|
| requests | 2.31.0 | 2.32.0 | changed |
| urllib3 | 2.0.7 | 2.0.7 | unchanged |

No unsupported lines.

Result: Passed.

### 15.10 Integrated dependency comparison

Observed:

- One modified requirements.txt.
- One added and one deleted line.
- Old/new changed line 1.
- Dependency classification.
- Null ownership without map.
- Configuration not_applicable.
- Dependency compared.
- Expected changed and unchanged declarations.

Result: Passed.

Mapped and unmapped dependency integration is also covered automatically.

### 15.11 Saved examples

Files:

- examples/p3_change_collection_example.json
- examples/p3_dependency_change_example.json

Both were regenerated.

The terminal reported:

    Both saved examples passed validation.

The pasted transcript omitted one dictionary-comprehension line, although the reported execution succeeded.

For future verification, use the saved files or a reproducible validation script rather than relying on the copied transcript alone.

## 16. Bugs Found and Fixed

### 16.1 Configuration conditional placement

Problem:

Configuration extraction was inside the no-map branch.

Fix:

Moved it outside the ownership conditional.

Mapped and unmapped checks passed.

### 16.2 Missing append

Problem:

Completed records were not appended to changed_files.

Fix:

Restored one append per completed record inside the loop.

The dependency fixture then returned one changed file.

### 16.3 Status placement

Problem:

Readable status was assigned only for normal paths.

Fix:

Moved assignment outside the rename/normal-path conditional.

The rename fixture was subsequently rerun successfully.

### 16.4 Installation requirement

Problem:

graphify>=0.9.0 could not be installed.

Correction:

Used graphifyy>=0.9.0.

Installed version 0.9.129 enabled the small graph-generation check.

Broader engine compatibility is not established by this check.

## 17. Automated Verification

### 17.1 Command

    .\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_p3_*.py" -v

### 17.2 Configuration tests

File:

    tests/test_p3_config_reader.py

Verified:

- Numeric timeout change.
- Unsupported dynamic expression.
- Missing declaration stays unknown.

Total: 3.

### 17.3 Ownership-matching tests

File:

    tests/test_p3_component_mapper.py

Verified:

- Correct folder ownership.
- Unknown path remains unmapped.
- Conflicting owners remain ambiguous.
- Similar folder name does not match.

Total: 4.

### 17.4 Map-validation tests

File:

    tests/test_p3_component_map_validation.py

Verified rejection of:

- Duplicate component IDs.
- Missing component names.
- files field supplied as text rather than a list.
- Parent-directory path such as ../outside.py.

Tests write temporary JSON files and exercise load_component_map.

Total: 4.

These cases are not exhaustive validation of every invalid map.

### 17.5 Dependency tests

File:

    tests/test_p3_dependency_reader.py

Verified:

- Changed version.
- Unchanged version.
- Unsupported range remains unresolved.
- Duplicate normalized names remain ambiguous.
- Missing declaration remains unresolved.

Total: 5.

### 17.6 Git integration tests

File:

    tests/test_p3_git_reader.py

Verified:

- Configuration with and without ownership map.
- Dependencies with and without ownership map.
- Identical commits return no changes.

Tests create and clean up temporary repositories.

Total: 3.

### 17.7 Latest result

    Ran 19 tests in 6.625s

    OK

All 19 passed in .venv.

| Area | Count |
|---|---:|
| Configuration | 3 |
| Ownership matching | 4 |
| Map validation | 4 |
| Dependency reader | 5 |
| Git integration | 3 |
| Total | 19 |

Runtime may vary.

### 17.8 Remaining coverage gaps

Not yet automatically verified:

- Rename handling.
- Binary handling.
- Deleted-file line locations.
- Other malformed map cases.
- Unsupported configuration/dependency change types.
- All classification rules.
- Command-line argument and error behavior.

## 18. Graph Engine Exploration

This section records setup exploration, not completed P3 integration.

### 18.1 Ownership boundary

Person 4 owns graph-engine setup and repairs.

Person 3 provides collected change information to the agreed interface.

### 18.2 Observed graph interface

The inspected engine contains:

- FailureLensGraphAdapter.load_digraph
- calculate_blast_radius
- CLI init and affected commands

load_digraph loads an existing graph.

The init command builds one from files currently on disk.

It does not automatically build a graph for an arbitrary historical head commit.

### 18.3 Initial graph

Graph generation on the small test repository succeeded:

- 3 nodes.
- 1 edge.

The edge represented file containment, not a caller dependency.

### 18.4 Caller example

Added separate test files:

- payment_service.py
- checkout_service.py

The checkout function calls process_payment.

Rebuilt graph:

- 7 nodes.
- 6 edges.

This does not mean seven services or six possible failures.

### 18.5 What remains unverified

The affected command’s result for this caller example was not shared.

The collector is not connected to the graph engine.

No claim is made that impact analysis is correct end to end.

### 18.6 Issues identified in inspected engine code

Items for Person 4 to evaluate:

- Fallback is global rather than per unmatched file.
- Symbol spans are approximated from neighboring node starts.
- Version compatibility is not checked by the inspected loading path.
- Coupling scores are hand-coded heuristics.
- Service names are guessed from paths.
- Generated service names must not replace declared ownership.

### 18.7 Generated files

Graph files were written inside the separate test repository:

    .failurelens/

A local .git/info/exclude rule was added there to ignore generated output.

This exclusion is local and not a shared repository policy.

## 19. Team Handoffs

### 19.1 Person 1 — Frontend

Use collector examples to display:

- Commit IDs.
- Changed files and statuses.
- Counts and locations.
- Categories.
- Ownership and warnings.
- Configuration/dependency comparisons.

Preserve unknown and unsupported states.

Example screens must be labelled as examples until connected.

### 19.2 Person 2 — Backend

Entry point:

    src.change_analysis.git_reader.get_changed_files

Arguments:

- repo_path
- base_commit
- head_commit
- component_map_path, optional

Returns a dictionary.

Agree on:

- Repository preparation and storage.
- Allowed repository paths.
- Request/response format.
- Error handling.
- Persistence.
- Execution model.

A path on a developer laptop is not automatically accessible to the backend server.

### 19.3 Person 4 — Dependency analysis

P3 provides:

- Repository.
- Base/head commits.
- Current/previous paths.
- Change statuses.
- Old/new line numbers.
- Binary indicators.

Agree on:

- Callable interface.
- Graph repository and commit matching.
- Deleted-code handling.
- Rename handling.
- Unmatched-file reporting.

Do not apply old-version line numbers to a new-version graph.

### 19.4 Person 5 — Model A

Requested:

- Full input list.
- Exact definitions.
- Calculation rules.
- Missing-value policy.
- One-commit versus commit-range prediction unit.
- feature_schema.json if available.
- Which inputs P3 must provide.

Reply has not yet been supplied in this conversation.

Do not invent feature values or substitute zero for unavailable history.

The ApacheJIT baseline must not be presented as a validated release-failure predictor.

## 20. Current Limitations

1. Committed versions only.
2. Path-based classification.
3. Manually declared ownership.
4. One ownership map used for both rename paths.
5. No integrated dependency impact.
6. Binary content not interpreted.
7. Two approved numeric configuration settings.
8. Limited supported configuration filenames and change types.
9. Limited exact numeric dependency pins.
10. Modified requirements.txt only for detailed integrated dependency comparison.
11. Declarations are not runtime values.
12. No compatibility or failure-risk assessment.
13. Database operations not parsed.
14. Infrastructure changes not interpreted.
15. Breaking API changes not detected.
16. Model A feature extraction pending input agreement.
17. Backend integration pending agreement.
18. Automated rename/binary coverage pending.
19. Final detailed-format scope needs team agreement.

## 21. Accuracy Rules

- Changed does not automatically mean risky.
- Source declarations are not verified runtime values.
- Categories are not semantic explanations.
- Ownership is not dependency impact.
- Unknown owners must not be invented.
- Ambiguity must remain visible.
- Unsupported values must not be guessed.
- Missing values must not become zero.
- Binary counts must not become zero.
- Missing dependency extraction does not prove removal.
- Version differences do not prove incompatibility.
- Parser coverage does not prove safety.
- Static relationships do not prove failure propagation.
- Passing tests supports only exercised behavior.

## 22. Progress Checklist

### Completed

- [x] Create change-analysis package.
- [x] Validate repository roots.
- [x] Read commit information.
- [x] Resolve commit references.
- [x] Collect changed files.
- [x] Collect counts and line locations.
- [x] Classify paths.
- [x] Load declared ownership maps.
- [x] Report mapped, unmapped and ambiguous ownership.
- [x] Compare supported configuration declarations.
- [x] Integrate configuration comparison.
- [x] Parse supported dependency pins.
- [x] Compare dependency versions from Git.
- [x] Integrate dependency comparison.
- [x] Verify both comparisons with and without ownership.
- [x] Verify identical-commit behavior.
- [x] Recheck rename/binary fixture manually.
- [x] Save example outputs and explanation.
- [x] Confirm first checkpoint pushed to nour.
- [x] Create local .venv.
- [x] Correct Graphify installation package name.
- [x] Run small graph-generation checks.
- [x] Add four invalid-map validation tests.
- [x] Run all 19 P3 tests successfully in .venv.

### Pending

- [ ] Confirm integration-guide location.
- [ ] Add automated rename and binary tests.
- [ ] Add targeted unsupported-case checks.
- [ ] Confirm current Git status and later checkpoint sharing.
- [ ] Agree on detailed formats required by the demo.
- [ ] Receive Model A definitions from Person 5.
- [ ] Implement assigned Model A features.
- [ ] Agree and implement backend integration with Person 2.
- [ ] Agree graph handoff with Person 4.
- [ ] Connect to the agreed engine interface.
- [ ] Run a backend-to-collector end-to-end example.

## 23. Work Log

| Stage | Result |
|---|---|
| Repository reader | Repository information printed |
| Commit comparison | Changed files listed |
| Counts and locations | Known examples matched |
| Classification | Categories and reasons returned |
| Ownership | Normal, unknown and ambiguous cases verified |
| Configuration | Supported changes extracted and integrated |
| Dependency reader | Supported pins parsed and compared |
| Dependency integration | Version changes appeared in collector |
| Collector repairs | Append and status-placement issues fixed |
| Initial tests | 9 passed |
| Dependency tests | 14 passed |
| Dependency integration test | 15 passed |
| Examples | Outputs saved and README updated |
| Virtual environment | Created and project dependencies installed |
| Engine exploration | Small graphs generated; integration not completed |
| Validation tests | Four invalid-map cases verified |
| Latest regression run | All 19 passed in .venv |

## 24. Next Step

Add automated rename and binary tests.

These should verify:

- Previous and destination paths.
- Readable rename status.
- Zero line changes for identical renamed content.
- Binary flag.
- Null binary counts and locations.
- Correct changed-file count.

Keep engine repairs with Person 4.

While waiting for Person 5’s feature definitions, continue independent collector validation and backend handoff preparation.