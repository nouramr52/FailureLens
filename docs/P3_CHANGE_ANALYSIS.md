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

Configuration and dependency comparison are now integrated into the main collector.

The tools read repository information without changing application files, checking out commits or installing packages.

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
8. Test and document the implementation.
9. Prepare outputs for frontend and backend integration.
10. Later integrate the agreed dependency-analysis interface and assigned Model A feature extraction.

The current implementation does not predict failures, generate hypotheses, run staging experiments or identify root causes.

## 3. Inputs

### 3.1 Application repository

The path must point to the application repository root.

Example:

    C:\Users\pc\P3-collector-test

The reader checks the root because Git can otherwise use a repository in a parent directory.

### 3.2 Base and head commits

- Base: older committed version.
- Head: newer committed version.

Full commit IDs and references such as HEAD and HEAD~1 are accepted.

References are resolved to verified full commit IDs.

### 3.3 Optional component map

A JSON file declares which paths belong to which components.

Example:

    examples/p3_component_map.json

This is manually declared ownership, not an automatically discovered dependency graph.

### 3.4 Standalone dependency-reader inputs

The dependency reader accepts either:

- A local requirements file to parse.
- A repository, two commits and a requirements.txt path to compare.

For its commit comparison, the file must exist at the same path in both commits.

## 4. Files

| File | Responsibility |
|---|---|
| src/change_analysis/__init__.py | Marks the directory as a Python package |
| src/change_analysis/git_reader.py | Reads Git changes and combines collector results |
| src/change_analysis/file_classifier.py | Classifies paths |
| src/change_analysis/component_mapper.py | Loads ownership rules and maps paths |
| src/change_analysis/config_reader.py | Compares selected Python configuration declarations |
| src/change_analysis/dependency_reader.py | Reads and compares supported dependency declarations |
| examples/p3_component_map.json | Normal example ownership map |
| examples/p3_component_map_ambiguous.json | Deliberately conflicting ownership map |
| examples/p3_change_collection_example.json | Saved collector output from an earlier implementation stage |
| examples/README_P3.md | Explains examples and their intended use |
| tests/test_p3_config_reader.py | Configuration comparison tests |
| tests/test_p3_component_mapper.py | Component-mapping tests |
| tests/test_p3_git_reader.py | Git collector integration tests |
| docs/P3_CHANGE_ANALYSIS.md | This documentation |

Dedicated dependency tests have not yet been added.

## 5. Main Collector Output

Commands print JSON.

### 5.1 Repository information

When no comparison is requested:

- repository_path
- head_commit
- commit_message
- committed_at

committed_at is the Git committer timestamp.

### 5.2 Commit comparison

When base and head commits are supplied:

- repository_path
- base_commit
- head_commit
- changed_files
- changed_file_count
- component_map_version

The command-line wrapper adds a top-level status.

### 5.3 Changed-file fields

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
| configuration_comparison | Supported configuration comparison result |
| dependency_comparison | Supported dependency comparison result |

### 5.4 Comparison-level statuses

Both integrated comparison helpers use:

| Status | Meaning |
|---|---|
| not_applicable | The file is not classified in the relevant category |
| unsupported | Relevant file is outside current support |
| error | Reading or comparison failed |
| compared | Supported comparison completed |

A compared status does not mean every value is known or that the file is safe.

Individual comparisons and coverage fields must also be checked.

## 6. Main Functions

### 6.1 run_git

Runs a Git command in the supplied repository.

Returns its output or raises a readable error.

Uses an argument list rather than constructing a shell command.

### 6.2 get_repository_info

Checks:

- The folder exists.
- Git recognizes the repository.
- The supplied folder is the repository root.
- A HEAD commit exists.

Reads the HEAD commit ID, subject and committer timestamp.

### 6.3 resolve_commit

Converts a reference into a verified full commit ID.

### 6.4 get_line_counts

Reads added and deleted line counts.

Handles detected rename paths and binary line-count markers.

### 6.5 get_changed_line_numbers

Reads changed line ranges from a zero-context diff.

Keeps old-version and new-version line numbers separate.

### 6.6 get_changed_files

Combines:

- Changed paths and statuses.
- Line counts.
- Changed line locations.
- File classification.
- Optional ownership.
- Configuration comparisons.
- Dependency comparisons.

Adds each completed file record to changed_files once.

### 6.7 classify_file

Applies path and filename rules.

Returns categories, reasons and the method version.

### 6.8 load_component_map

Reads and validates the declared component-map file.

### 6.9 map_file_to_component

Matches paths against exact-file and folder-prefix rules.

Reports mapped, unmapped or ambiguous ownership.

### 6.10 compare_settings

Compares supported configuration declarations in two Python source strings.

Does not execute those strings.

### 6.11 get_configuration_comparison

Checks whether a changed file supports configuration comparison.

For supported files, reads both committed versions and calls compare_settings.

Runs independently of component mapping.

### 6.12 normalize_package_name

Normalizes dependency names:

- Converts names to lowercase.
- Replaces runs of hyphens, underscores or dots with one hyphen.

### 6.13 parse_requirements

Extracts supported exact numeric pins.

Returns:

- Package names and versions.
- Ambiguous repeated declarations.
- Unsupported line numbers.
- Extraction method.
- Coverage information.

Does not install packages.

### 6.14 compare_requirements

Compares extracted declarations from two source strings.

Reports changed, unchanged or unresolved comparisons.

Does not determine compatibility or failure risk.

### 6.15 get_dependency_comparison

Checks whether a changed file supports dependency comparison.

Current requirements:

- Dependency classification.
- Non-binary content.
- Modified status.
- Exact filename requirements.txt.

Reads the file from both commits and calls compare_requirements.

Runs independently of component mapping.

## 7. Commands

Run from:

    C:\Users\pc\FailureLens

Use py on this machine. The python command currently invokes the Windows Store installation shortcut.

### 7.1 Read repository information

    py -m src.change_analysis.git_reader .

### 7.2 Compare the latest two commits

    py -m src.change_analysis.git_reader . --base HEAD~1 --head HEAD

Both --base and --head must be supplied together.

### 7.3 Compare another repository

    py -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base HEAD~1 --head HEAD

### 7.4 Compare with a component map

    py -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base a55c3cce927ca807f46613139629dba6f5b131a6 --head f2aa42c4c01af0204ed1c4dd463c74da6312cd59 --component-map examples/p3_component_map.json

The map path is relative to the terminal’s current directory.

### 7.5 Classify paths

    py -m src.change_analysis.file_classifier checkout/service.py checkout/settings.py requirements.txt migrations/003_add_status.sql openapi.yaml compose.yaml tests/test_checkout.py README.md sample.bin

### 7.6 Check ownership

    py -m src.change_analysis.component_mapper --map examples/p3_component_map.json checkout/settings.py payment/service.py settings.py "payment gateway.py" README.md

### 7.7 Check ambiguous ownership

    py -m src.change_analysis.component_mapper --map examples/p3_component_map_ambiguous.json settings.py

### 7.8 Compare configuration directly

    py -m src.change_analysis.config_reader "C:\Users\pc\P3-collector-test" --base a55c3cce927ca807f46613139629dba6f5b131a6 --head f2aa42c4c01af0204ed1c4dd463c74da6312cd59 --file settings.py

### 7.9 Read a local requirements file

    py -m src.change_analysis.dependency_reader "C:\Users\pc\P3-collector-test\requirements.txt"

Reads the current file, not its history.

### 7.10 Compare dependencies directly from commits

    py -m src.change_analysis.dependency_reader "C:\Users\pc\P3-collector-test" --base 420f1aa --head 94939df --file requirements.txt

--base, --head and --file must be supplied together.

### 7.11 Compare dependencies through the main collector

    py -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base 420f1aa --head 94939df

The requirements.txt record includes dependency_comparison.

### 7.12 Run current automated tests

    py -m unittest discover -s tests -p "test_p3_*.py" -v

Uses Python’s built-in unittest module.

Git integration tests also require Git.

### 7.13 Validate the saved JSON example

    py -c "import json; from pathlib import Path; data = json.loads(Path('examples/p3_change_collection_example.json').read_text(encoding='utf-8-sig')); assert data['status'] == 'success', data; assert data['changed_file_count'] == 2, data; print('Valid example: success, 2 changed files')"

The existing saved example predates dependency integration.

## 8. File Classification

Method:

    path_rules_v1

Classification uses paths and filenames.

It does not interpret the meaning of changed code.

A file can have multiple categories.

### 8.1 Categories

| Category | Example | What is identified |
|---|---|---|
| code | checkout/service.py | Recognized source-code extension |
| configuration | settings.py, compose.yaml | Recognized configuration filename or extension |
| dependency | requirements.txt | Recognized manifest or lock file |
| database | migrations/003_add_status.sql | Migration location or database-related format |
| api | openapi.yaml | Recognized API contract filename |
| infrastructure | compose.yaml, Dockerfile | Recognized deployment or infrastructure path |
| test | tests/test_checkout.py | Recognized test path or naming convention |
| documentation | README.md | Recognized documentation path or filename |
| other | sample.bin | No supported rule matched |

### 8.2 Multiple categories

Examples:

- checkout/settings.py: code and configuration.
- openapi.yaml: configuration and API.
- compose.yaml: configuration and infrastructure.
- tests/test_checkout.py: code and test.

### 8.3 Limits

Classification identifies a file type, not its exact operations.

Currently:

- Migration operations are not interpreted.
- Infrastructure settings are not compared.
- Breaking API changes are not detected.
- Dependency interpretation is limited to the requirements support described below.

## 9. Declared Component Mapping

### 9.1 Purpose

Connect paths to declared components.

Example:

    settings.py → Checkout
    payment.py → Payment

This identifies ownership, not dependency impact.

### 9.2 Normal map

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

Other applications need their own ownership map.

### 9.3 Matching behavior

- Exact-file rules match declared paths.
- Folder-prefix rules match paths inside the declared folder.
- Multiple rules for one component produce one match.
- Different matching components produce ambiguity.
- Similar folder names must not match accidentally.

Example:

    checkout/service.py → matches checkout/
    checkout_backup/service.py → does not match checkout/

### 9.4 Statuses

| Status | Meaning |
|---|---|
| mapped | Exactly one component matches |
| unmapped | No declared component matches |
| ambiguous | More than one component matches |

Results include matching rules, map version, declared provenance and warnings.

### 9.5 Ambiguous example

File:

    examples/p3_component_map_ambiguous.json

```json
{
  "map_version": "ambiguous_demo_v1",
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
      "files": ["settings.py"]
    }
  ]
}
```

Both components deliberately claim settings.py.

Expected behavior:

- Ownership remains ambiguous.
- Both owners remain visible.
- A warning requests clarification.
- Neither is silently selected.

Command success does not mean ownership was resolved.

### 9.6 Renames

Previous and destination paths use the same supplied map.

Historical ownership is not reconstructed.

### 9.7 Without a map

These fields are null:

- component_mapping
- old_path_component_mapping
- component_map_version

Configuration and dependency comparison still run.

## 10. Configuration Comparison

### 10.1 Purpose

Report supported source-level changes such as:

    PAYMENT_TIMEOUT: 5 → 1

This is not proof of effective runtime configuration.

### 10.2 Supported settings

- PAYMENT_TIMEOUT
- RETRIES

Method:

    python_numeric_literals_v1

### 10.3 Extraction

Uses Python’s syntax tree.

Supports direct top-level assignments and annotated assignments for approved names.

Accepted values:

- Non-negative integers.
- Non-negative finite floating-point numbers.

Booleans are not accepted as numeric settings.

Configuration code is not executed.

### 10.4 Value statuses

| Status | Meaning |
|---|---|
| known | Supported numeric literal extracted |
| not_declared | No supported top-level declaration found |
| unsupported | Declaration exists but its expression or value is unsupported |

Unknown values use null, not zero.

### 10.5 Comparison statuses

| Status | Meaning |
|---|---|
| changed | Both values known and different |
| unchanged | Both values known and equal |
| unresolved | At least one value not known |

### 10.6 Dynamic values

Example:

```python
PAYMENT_TIMEOUT = int(os.getenv("PAYMENT_TIMEOUT"))
```

This lookup is not executed or guessed.

The value is unsupported and the comparison unresolved.

### 10.7 Integrated support

Currently:

- Modified files.
- Non-binary files.
- Exact filenames settings.py and config.py.
- Same path in both commits.

Other configuration formats and change types are unsupported.

### 10.8 Limits

Does not resolve imports, environment variables, function calls, computed expressions, conditional assignments or runtime overrides.

It does not implement complete Python execution semantics.

## 11. Dependency Comparison

### 11.1 Purpose

Report supported declared-version changes such as:

    requests: 2.31.0 → 2.32.0

This is not an installed-version check or risk prediction.

### 11.2 Integration status

Dependency comparison is available:

- As a standalone reader.
- Through the main Git collector.

The collector adds dependency_comparison to each changed-file record.

### 11.3 Supported format

Method:

    requirements_exact_numeric_pins_v1

Examples:

```text
requests==2.32.0
urllib3==2.0.7
```

Supports package names followed by == and a simple numeric version.

This is a limited parser, not a complete requirements-format implementation or version validator.

### 11.4 Parsing behavior

- Skips blank lines.
- Skips full-line comments.
- Handles a leading UTF-8 marker.
- Normalizes extracted package names.
- Reports unsupported line numbers.
- Marks repeated supported declarations as ambiguous.
- Does not install packages.

### 11.5 Package statuses

| Status | Meaning |
|---|---|
| known | Supported exact numeric pin extracted |
| ambiguous | Repeated supported declarations use the same normalized name |
| not_extracted | No supported declaration for the name was extracted from that side |

not_extracted is used during comparison.

It does not prove absence or removal.

### 11.6 Comparison statuses

| Status | Meaning |
|---|---|
| changed | Both extracted versions known and strings differ |
| unchanged | Both extracted versions known and strings match |
| unresolved | At least one side not known |

Versions are compared as strings.

The reader does not determine semantic equivalence, upgrade order or downgrade order.

### 11.7 Missing extraction

Example:

```text
Old: requests==2.31.0
New: requests>=2.31.0
```

The range is unsupported.

The comparison must remain unresolved rather than claiming package removal.

Packages appearing only in unsupported syntax may not appear in comparisons.

Unsupported-line information must therefore be retained.

### 11.8 Coverage

| Value | Meaning |
|---|---|
| supported_subset | No non-comment lines were rejected by the limited parser |
| partial | At least one line was unsupported |

Comparison output includes separate old and new coverage and unsupported-line lists.

Coverage does not establish installability, completeness or safety.

Duplicate supported declarations may remain ambiguous even with supported_subset coverage.

### 11.9 Integrated file eligibility

The main collector currently compares:

- Dependency-classified files.
- Non-binary files.
- Modified files only.
- Exact filename requirements.txt.
- Same path in both commits.

Added, deleted and renamed manifests are currently unsupported for detailed comparison.

Other manifests and lock-file formats are classified but not interpreted.

### 11.10 Integrated statuses

| Status | Example |
|---|---|
| not_applicable | A code file with no dependency classification |
| unsupported | package.json or an added requirements.txt |
| error | Git content could not be read |
| compared | Supported requirements comparison completed |

A compared status may still contain unresolved entries or partial coverage.

### 11.11 Example integrated result

```json
{
  "status": "compared",
  "reason": null,
  "extraction_method": "requirements_exact_numeric_pins_v1",
  "old_coverage": "supported_subset",
  "new_coverage": "supported_subset",
  "old_unsupported_lines": [],
  "new_unsupported_lines": [],
  "comparisons": [
    {
      "package": "requests",
      "old": {
        "status": "known",
        "version": "2.31.0"
      },
      "new": {
        "status": "known",
        "version": "2.32.0"
      },
      "comparison_status": "changed"
    }
  ]
}
```

### 11.12 Limits

Unsupported examples include:

- Ranges.
- Extras.
- Environment markers.
- URLs and Git dependencies.
- Editable installations.
- Included requirements files.
- Hash options.
- Inline comments.
- Pre-release and other non-numeric versions.

Does not check:

- Resolved or transitive dependencies.
- Installed or runtime versions.
- Compatibility.
- Vulnerabilities.
- Failure causation.

When unsupported syntax exists, known pins are partial observations rather than an authoritative dependency set.

## 12. Interpreting Git Results

### 12.1 Added files

May contain added lines, no old changed lines and new changed lines.

Detailed configuration and dependency comparison currently does not support added files.

### 12.2 Deleted files

May contain deleted lines, old changed lines and no new changed lines.

New-version graph analysis cannot inspect deleted code there.

Later integration requires an old-version graph or file-level fallback.

### 12.3 Renames

Git can report a detected rename such as R100.

The manually verified example had identical content and zero line changes.

The readable status must be assigned for every change type, including renames.

### 12.4 Binary files

- Counts are null.
- Line locations are null.
- is_binary is true.
- A note explains unavailable line locations.

Null does not mean zero.

### 12.5 Identical commits

Return:

```json
{
  "changed_files": [],
  "changed_file_count": 0
}
```

### 12.6 Committed changes only

Uncommitted working-directory changes are not currently collected.

## 13. Manual Verification

Checks were completed incrementally.

An earlier successful check does not automatically verify later changes.

### 13.1 Repository information

Repository:

    C:\Users\pc\FailureLens

Observed HEAD at the time:

    74fa0ba3e4977d34ae2adac5912c6d1c1b9d6f82

Message:

    chore: remove odysseus configuration and mockup files

Committer timestamp:

    2026-11-09T23:29:26+02:00

Result: Passed.

This is a historical record, not the current repository HEAD.

### 13.2 Deleted files

Compared:

    4326a3ac55a5c2704e4fccd6514fa7e6fa2ee1e7
    →
    74fa0ba3e4977d34ae2adac5912c6d1c1b9d6f82

| File | Added | Deleted |
|---|---:|---:|
| .odysseusignore | 0 | 15 |
| .odysseusrules | 0 | 15 |
| failurelens_sidebar_mockup.html | 0 | 637 |

All were reported as deleted.

Result: Passed at that stage.

### 13.3 Added and modified files

Repository:

    C:\Users\pc\P3-collector-test

Compared:

    a55c3cce927ca807f46613139629dba6f5b131a6
    →
    f2aa42c4c01af0204ed1c4dd463c74da6312cd59

| File | Status | Added | Deleted | Old lines | New lines |
|---|---|---:|---:|---|---|
| payment.py | added | 2 | 0 | none | 1, 2 |
| settings.py | modified | 1 | 1 | 1 | 1 |

Result: Passed.

### 13.4 Rename and binary file

Compared:

    f2aa42c4c01af0204ed1c4dd463c74da6312cd59
    →
    41cbe622b8758e9e6df555ca048a453b24e74257

Observed:

- payment.py renamed to payment gateway.py.
- Git status R100.
- Zero added and deleted lines.
- Empty changed-line lists.
- sample.bin reported as binary.
- Binary counts and locations were null.

Result: Passed before later configuration and dependency integration.

The rename fixture has not yet been rerun after the latest collector repair.

### 13.5 Identical commits

Returned no changed files and count zero.

Result: Passed manually and through the automated integration test.

### 13.6 Classification

Example paths covered all eight named categories plus other.

Multiple-category examples were observed.

Result: Passed for tested paths.

### 13.7 Ownership

| Path | Observed ownership |
|---|---|
| checkout/settings.py | Checkout |
| payment/service.py | Payment |
| settings.py | Checkout |
| payment gateway.py | Payment |
| README.md | Unmapped |

Integrated checks also retained both rename-path mappings and the map version.

Result: Passed at the tested stages.

### 13.8 Configuration

| Setting | Old | New | Result |
|---|---:|---:|---|
| PAYMENT_TIMEOUT | 5 | 1 | changed |
| RETRIES | 2 | 2 | unchanged |

Passed standalone and integrated.

### 13.9 Configuration with and without ownership

Both execution paths returned the same configuration comparison.

Ownership was null without a map and populated with a map.

Result: Passed manually and automatically.

### 13.10 Ambiguous ownership

Both Checkout and Payment claimed settings.py.

Observed ambiguity, both owners and a clarification warning.

Result: Passed.

Downstream ambiguity handling is not yet verified.

### 13.11 Saved JSON example

File:

    examples/p3_change_collection_example.json

Validation printed:

    Valid example: success, 2 changed files

Result: Passed.

This example predates dependency integration.

### 13.12 Local dependency parsing

Observed:

- requests: known 2.32.0.
- urllib3: known 2.0.7.
- No unsupported lines.

Result: Passed for this example.

### 13.13 Dependency source-string comparison

Observed:

- requests: 2.31.0 → 2.32.0, changed.
- urllib3: 2.0.7 → 2.0.7, unchanged.

Result: Passed for this example.

### 13.14 Standalone dependency comparison from Git

Command:

    py -m src.change_analysis.dependency_reader "C:\Users\pc\P3-collector-test" --base 420f1aa --head 94939df --file requirements.txt

Resolved base:

    420f1aa8d4d8d4e7976a3af91b7e63865e9f8f85

Resolved head:

    94939dfeb1d5d5d7adeb2c101e98b9f8d85477f6

Observed:

| Package | Old | New | Result |
|---|---|---|---|
| requests | 2.31.0 | 2.32.0 | changed |
| urllib3 | 2.0.7 | 2.0.7 | unchanged |

No unsupported lines.

Result: Passed.

### 13.15 Integrated dependency comparison

Command:

    py -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base 420f1aa --head 94939df

Observed:

- One changed file: requirements.txt.
- Status: modified.
- One added and one deleted line.
- Old changed line: 1.
- New changed line: 1.
- Category: dependency.
- Ownership fields: null because no map was supplied.
- Configuration comparison: not_applicable.
- Dependency comparison: compared.
- requests: 2.31.0 → 2.32.0, changed.
- urllib3: 2.0.7 → 2.0.7, unchanged.
- Both coverage fields: supported_subset.
- Both unsupported-line lists: empty.

Result: Passed for this fixture.

Integrated dependency comparison with a component map has not yet been specifically tested.

## 14. Bugs Found and Fixed

### 14.1 Configuration conditional placement

Configuration comparison was inside the no-component-map branch.

Effect:

- Configuration results disappeared when a map was supplied.

Fix:

- Moved the comparison call outside the ownership conditional.

Verification:

- Manual mapped and unmapped runs passed.
- Automated integration test passed.

### 14.2 Missing file append

During dependency integration, this call was missing:

    changed_files.append(file_record)

Effect:

- Files were processed but never added to the returned list.
- The dependency fixture incorrectly returned zero changed files.

Fix:

- Restored the append once per completed record inside the loop.

Verification:

- Dependency fixture returned requirements.txt and count one.
- All 9 existing tests passed afterward.

### 14.3 Status assignment placement

Readable status assignment was inside the normal-path branch.

Effect:

- Renamed or copied records could lack status.

Fix:

- Moved status assignment outside the path-parsing conditional.

Verification limit:

- The updated code assigns status for all parsed change types.
- The existing 9 tests do not automatically cover renames.
- Rename fixture re-verification remains pending.

## 15. Automated Verification

### 15.1 Command

    py -m unittest discover -s tests -p "test_p3_*.py" -v

### 15.2 Configuration tests

File:

    tests/test_p3_config_reader.py

| Test | Verified behavior |
|---|---|
| Numeric timeout change | Detects known 5 → 1 change |
| Dynamic expression | Remains unsupported and unresolved |
| Missing declaration | Remains unknown rather than zero |

Total: 3.

### 15.3 Ownership tests

File:

    tests/test_p3_component_mapper.py

| Test | Verified behavior |
|---|---|
| Folder ownership | checkout/service.py maps to Checkout |
| Unknown path | README.md stays unmapped |
| Conflicting owners | settings.py stays ambiguous |
| Folder boundary | checkout_backup/ does not match checkout/ |

Total: 4.

Uses in-memory maps rather than map-file loading.

### 15.4 Git integration tests

File:

    tests/test_p3_git_reader.py

Temporary repositories are created, committed and cleaned up.

Existing application repositories are not modified.

| Test | Verified behavior |
|---|---|
| Configuration with and without a map | Same configuration result and expected ownership difference |
| Identical commits | Empty list and zero count |

Total: 2.

The mapped test also exercises loading a valid JSON map.

### 15.5 Latest observed run

Run after dependency integration and collector repair:

    Ran 9 tests in 3.876s

    OK

All 9 existing tests passed.

This confirms the previously tested behavior still passes.

It does not automatically verify dependency correctness.

### 15.6 Coverage gaps

Not yet automatically verified:

- Dependency parsing and comparison.
- Dependency commit reading.
- Integrated dependency comparison with and without a map.
- Unsupported dependency formats and change types.
- Rename and binary handling.
- Deleted-file line locations.
- Invalid component maps.
- Unsupported configuration files and change types.
- All classification rules.
- Command-line error behavior.

## 16. Saved Team Example

Files:

- examples/p3_change_collection_example.json
- examples/README_P3.md

### 16.1 Frontend use

Helps Person 1 display:

- Commit IDs.
- Changed files.
- Statuses.
- Line counts.
- Categories.
- Ownership and warnings.
- Configuration comparisons.

Example-based screens must remain labelled as example data.

### 16.2 Backend use

Entry point:

    src.change_analysis.git_reader.get_changed_files

Arguments:

- repo_path
- base_commit
- head_commit
- component_map_path, optional

Returns a dictionary.

The command-line wrapper adds the top-level success status.

Final API and database contracts still need agreement with Person 2.

### 16.3 Example freshness

The saved JSON was generated before dependency integration.

It does not yet represent the complete current output structure.

Regenerate it and update examples/README_P3.md after dependency tests are added.

Do not treat the earlier file as the final API contract.

## 17. Current Limitations

1. Only committed versions are compared.
2. Classification is path-based.
3. Ownership is declared, not automatically recovered.
4. Rename paths use one supplied map.
5. Ownership does not calculate dependency impact.
6. Binary content is not interpreted.
7. Configuration extraction supports two approved numeric settings.
8. Detailed configuration comparison supports modified settings.py and config.py files only.
9. Dependency extraction supports simple exact numeric pins.
10. Detailed dependency comparison supports modified requirements.txt files only.
11. Declarations are not verified installed or runtime values.
12. Dependency changes are not compatibility or risk assessments.
13. Database operations are not parsed.
14. Infrastructure changes are not interpreted.
15. Breaking API changes are not detected.
16. Graphify integration is not completed.
17. Model A feature extraction is not completed.
18. Backend API and database integration are not completed.
19. Saved output examples need refreshing.
20. Dedicated dependency tests are pending.

## 18. Accuracy Rules

- Changed does not automatically mean risky.
- Source configuration is not verified runtime configuration.
- A category is not a semantic explanation.
- Ownership is not a dependency relationship.
- Unknown owners must not be invented.
- Ambiguity must remain visible.
- Unsupported values must not be guessed.
- Missing values must not become zero.
- Binary counts must not become zero.
- Missing extraction does not prove package removal.
- Declared dependency versions are not installed versions.
- Version differences do not prove incompatibility or failure.
- Parser coverage does not prove application safety.
- Compared does not mean every observation is known.
- Passing tests supports only exercised behavior.

## 19. Progress Checklist

### Completed

- [x] Create change-analysis package.
- [x] Validate repository roots.
- [x] Read HEAD information.
- [x] Resolve commit references.
- [x] Collect changed files.
- [x] Collect line counts and locations.
- [x] Manually verify initial rename and binary examples.
- [x] Classify paths with reasons and method version.
- [x] Load a valid ownership map.
- [x] Map current and previous paths.
- [x] Report unmapped and ambiguous ownership.
- [x] Compare supported numeric configuration declarations.
- [x] Integrate configuration comparison.
- [x] Verify configuration with and without a map.
- [x] Automatically verify identical-commit behavior.
- [x] Add initial 9 automated tests.
- [x] Save and validate the earlier JSON example.
- [x] Prepare earlier example documentation.
- [x] Commit and push the first checkpoint to nour.
- [x] Create dependency test commits.
- [x] Parse supported dependency pins.
- [x] Compare dependency source strings.
- [x] Compare requirements.txt from Git commits.
- [x] Integrate dependency comparison into the main collector.
- [x] Manually verify the integrated dependency fixture.
- [x] Restore missing file append.
- [x] Correct readable-status assignment placement.
- [x] Rerun all 9 existing tests successfully.

### Pending

- [ ] Add dedicated dependency tests.
- [ ] Automatically test dependency integration.
- [ ] Test integrated dependency comparison with a component map.
- [ ] Rerun rename fixture after the latest repair.
- [ ] Refresh saved output examples and their README.
- [ ] Test invalid component maps.
- [ ] Expand rename, binary and deletion test coverage.
- [ ] Expand supported formats only as required by the agreed demo.
- [ ] Integrate the agreed dependency-analysis interface.
- [ ] Agree on Model A features with Person 5.
- [ ] Implement assigned feature extraction.
- [ ] Agree on backend integration with Person 2.
- [ ] Commit and push the next verified checkpoint.

## 20. Work Log

| Step | Work | Verification |
|---|---|---|
| 1 | Repository reader | Repository information printed |
| 2 | Commit comparison | Changed files listed |
| 3 | Line counts | Counts observed |
| 4 | Changed-line locations | Locations observed |
| 5 | Rename and binary examples | Manual checks passed |
| 6 | Classification | Example paths classified |
| 7 | Classification integration | Categories appeared in output |
| 8 | Declared ownership | Standalone examples passed |
| 9 | Ownership integration | Ownership appeared in output |
| 10 | Configuration extraction | Timeout and retries compared |
| 11 | Configuration integration | Results appeared with ownership |
| 12 | Conditional-placement fix | Worked with and without map |
| 13 | Configuration tests | 3 passed |
| 14 | Ambiguous ownership | Both owners retained |
| 15 | Ownership tests | Combined 7 passed |
| 16 | Git integration tests | Combined 9 passed |
| 17 | Saved example | JSON validation passed |
| 18 | First checkpoint | User confirmed push to nour |
| 19 | Dependency fixtures | Two version commits created |
| 20 | Dependency parser | Exact pins extracted |
| 21 | Dependency comparison | Changed and unchanged results observed |
| 22 | Git dependency reader | Committed versions compared |
| 23 | Dependency integration | Initial empty-list bug identified |
| 24 | Collector repair | Append restored and status assignment corrected |
| 25 | Integrated dependency check | One modified requirements file returned |
| 26 | Regression run | All 9 existing tests passed |

## 21. Next Step

Add dedicated automated dependency tests.

Initial cases should cover:

1. A known version change.
2. An unchanged declaration.
3. Unsupported syntax remaining unresolved.
4. Repeated normalized package names remaining ambiguous.
5. Dependency comparison inside the full collector.

Then:

1. Run the complete P3 suite.
2. Refresh example outputs.
3. Update documentation.
4. Commit the next verified checkpoint.