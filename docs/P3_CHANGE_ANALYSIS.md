# P3 — Change Collection and Analysis

## 1. Purpose

This document explains Person 3’s implementation, how to run it, what has been verified, and what is still missing.

The collector compares two committed versions of an application and reports:

- Which files changed.
- Whether each file was added, modified, deleted or renamed.
- How many lines were added and deleted.
- Where the changed lines are located.
- What categories each file belongs to.
- Which declared component owns each file.
- Selected configuration values before and after the change.

The collector reads Git information without changing application files or commits.

## 2. Person 3’s Responsibilities

Person 3 is responsible for collecting and describing changes so that other FailureLens components can use them.

Current responsibilities:

1. Read repository and commit information.
2. Compare two commits.
3. Collect changed files and line locations.
4. Classify files using explicit path rules.
5. Map files to declared components.
6. Extract selected configuration changes.
7. Document behavior, limitations and verification.

The current implementation does not predict failures, generate hypotheses, run staging experiments or identify root causes.

## 3. Inputs

### 3.1 Repository path

The path must point to the application repository root.

Example:

    C:\Users\pc\P3-collector-test

The collector checks the root because Git can otherwise silently use a repository from a parent directory.

### 3.2 Base commit

The older committed version.

Example:

    a55c3cce927ca807f46613139629dba6f5b131a6

### 3.3 Head commit

The newer committed version.

Example:

    f2aa42c4c01af0204ed1c4dd463c74da6312cd59

Git references such as `HEAD` and `HEAD~1` are also accepted. They are resolved to full commit IDs.

### 3.4 Optional component map

A JSON file declaring which paths belong to which components.

Example:

    examples/p3_component_map.json

This is a manually declared ownership map. It is not an automatically discovered dependency graph.

## 4. Output

The command prints JSON.

### 4.1 Repository information

When no commit comparison is requested, the output contains:

- `repository_path`
- `head_commit`
- `commit_message`
- `committed_at`

`committed_at` is the Git committer timestamp.

### 4.2 Commit comparison

When base and head commits are supplied, the output contains:

- `repository_path`
- `base_commit`
- `head_commit`
- `changed_files`
- `changed_file_count`
- `component_map_version`

### 4.3 Changed-file information

Each changed-file record contains:

| Field | Meaning |
|---|---|
| `path` | Reported file path; the destination for a rename |
| `old_path` | Previous path for a detected rename or copy |
| `status` | Readable Git change type |
| `git_status` | Original Git status, such as `M` or `R100` |
| `lines_added` | Added-line count, or null for binary files |
| `lines_deleted` | Deleted-line count, or null for binary files |
| `is_binary` | Whether Git reported binary line counts |
| `old_changed_lines` | Changed line numbers in the older version |
| `new_changed_lines` | Changed line numbers in the newer version |
| `line_location_note` | Explanation when line locations need special handling |
| `classification` | Classification of the reported path |
| `old_path_classification` | Classification of the previous path, if present |
| `component_mapping` | Declared ownership of the reported path, if requested |
| `old_path_component_mapping` | Declared ownership of the previous path |
| `configuration_comparison` | Result of the supported configuration comparison |

## 5. Files

| File | Responsibility |
|---|---|
| `src/change_analysis/__init__.py` | Marks the directory as a Python package |
| `src/change_analysis/git_reader.py` | Reads repository information and combines change-analysis results |
| `src/change_analysis/file_classifier.py` | Classifies file paths |
| `src/change_analysis/component_mapper.py` | Loads declared ownership rules and maps paths |
| `src/change_analysis/config_reader.py` | Compares selected Python configuration declarations |
| `examples/p3_component_map.json` | Example ownership map for the test repository |
| `tests/test_p3_config_reader.py` | Automated configuration comparison tests |
| `docs/P3_CHANGE_ANALYSIS.md` | This documentation |

## 6. Main Functions

### 6.1 `run_git`

Runs a Git command inside the supplied repository.

It returns the output or raises a readable error.

It uses an argument list rather than building a shell command.

### 6.2 `get_repository_info`

Checks that:

- The folder exists.
- Git recognizes the repository.
- The supplied folder is the repository root.
- A HEAD commit exists.

It then reads the latest commit ID, subject and committer timestamp.

### 6.3 `resolve_commit`

Converts a reference such as `HEAD~1` into a verified full commit ID.

### 6.4 `get_line_counts`

Reads added and deleted line counts using Git’s numeric diff output.

It supports detected renames and recognizes binary files.

### 6.5 `get_changed_line_numbers`

Reads changed line ranges from a zero-context Git diff.

It records old-version and new-version line numbers separately.

### 6.6 `get_changed_files`

Combines:

- Changed paths and statuses.
- Line counts.
- Changed line locations.
- File classification.
- Optional component ownership.
- Supported configuration comparisons.

Each changed file is added to the output once.

### 6.7 `classify_file`

Applies path and filename rules.

It returns categories, reasons and the classification method version.

### 6.8 `load_component_map`

Reads and validates the declared component-map file.

### 6.9 `map_file_to_component`

Matches a path against exact-file and folder-prefix rules.

It reports whether ownership is mapped, unmapped or ambiguous.

### 6.10 `compare_settings`

Compares supported configuration declarations in two Python source strings.

It does not execute those strings.

### 6.11 `get_configuration_comparison`

Decides whether a changed file supports configuration comparison.

For supported files, it reads both committed versions and calls `compare_settings`.

This function is called whether or not a component map was supplied.

## 7. Running the Commands

Run commands from the FailureLens repository root:

    C:\Users\pc\FailureLens

On this machine, use `py`. The `python` command currently opens the Windows Store installation shortcut.

### 7.1 Read repository information

    py -m src.change_analysis.git_reader .

### 7.2 Compare the latest two commits

    py -m src.change_analysis.git_reader . --base HEAD~1 --head HEAD

Both `--base` and `--head` must be supplied together.

### 7.3 Compare commits in another repository

    py -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base HEAD~1 --head HEAD

### 7.4 Compare with a component map

    py -m src.change_analysis.git_reader "C:\Users\pc\P3-collector-test" --base a55c3cce927ca807f46613139629dba6f5b131a6 --head f2aa42c4c01af0204ed1c4dd463c74da6312cd59 --component-map examples/p3_component_map.json

The component-map path above is relative to the terminal’s current directory.

### 7.5 Classify paths directly

    py -m src.change_analysis.file_classifier checkout/service.py checkout/settings.py requirements.txt migrations/003_add_status.sql openapi.yaml compose.yaml tests/test_checkout.py README.md sample.bin

### 7.6 Check declared ownership directly

    py -m src.change_analysis.component_mapper --map examples/p3_component_map.json checkout/settings.py payment/service.py settings.py "payment gateway.py" README.md

### 7.7 Compare supported configuration directly

    py -m src.change_analysis.config_reader "C:\Users\pc\P3-collector-test" --base a55c3cce927ca807f46613139629dba6f5b131a6 --head f2aa42c4c01af0204ed1c4dd463c74da6312cd59 --file settings.py

### 7.8 Run configuration tests

    py -m unittest discover -s tests -p "test_p3_config_reader.py" -v

No additional testing package is needed for this command.

## 8. File Classification

Classification method:

    path_rules_v1

Classification uses paths and filenames. It does not inspect the meaning of the changed code.

A file may belong to multiple categories.

### 8.1 Supported categories

| Category | Example | What the rule identifies |
|---|---|---|
| `code` | `checkout/service.py` | Recognized source-code extension |
| `configuration` | `settings.py`, `compose.yaml` | Recognized configuration filename or extension |
| `dependency` | `requirements.txt` | Recognized manifest or lock file |
| `database` | `migrations/003_add_status.sql` | Migration location or database-related file format |
| `api` | `openapi.yaml` | Recognized API contract filename |
| `infrastructure` | `compose.yaml`, `Dockerfile` | Recognized deployment or infrastructure path |
| `test` | `tests/test_checkout.py` | Recognized test path or naming convention |
| `documentation` | `README.md` | Recognized documentation path or filename |
| `other` | `sample.bin` | No supported classification rule matched |

### 8.2 Multiple categories

Examples:

- `checkout/settings.py`: `code`, `configuration`
- `openapi.yaml`: `configuration`, `api`
- `compose.yaml`: `configuration`, `infrastructure`
- `tests/test_checkout.py`: `code`, `test`

### 8.3 Classification limits

A category identifies the type of file that changed.

It does not establish what the change does.

Examples:

- A migration file is database-related, but its schema operations are not interpreted.
- A dependency manifest is dependency-related, but package-version changes are not yet extracted.
- A Compose file is infrastructure-related, but service or resource changes are not yet interpreted.
- An OpenAPI file is API-related, but breaking API changes are not yet detected.

## 9. Declared Component Mapping

### 9.1 Purpose

Component mapping connects file paths to application components.

Example:

    settings.py → Checkout
    payment.py → Payment

This helps later stages associate changes with components.

It does not determine which other components depend on them.

### 9.2 Example map

File:

    examples/p3_component_map.json

Contents:

```json
{
  "map_version": "demo_components_v1",
  "components": [
    {
      "id": "checkout",
      "name": "Checkout",
      "path_prefixes": [
        "checkout/"
      ],
      "files": [
        "settings.py"
      ]
    },
    {
      "id": "payment",
      "name": "Payment",
      "path_prefixes": [
        "payment/"
      ],
      "files": [
        "payment.py",
        "payment gateway.py"
      ]
    }
  ]
}
```

This map is intended for the example repository. Other applications need their own ownership rules.

### 9.3 Matching rules

- Exact-file rules match one declared path.
- Folder-prefix rules match files under a declared folder.
- Multiple rules for the same component produce one component match.
- Matching different components produces an ambiguous result.

### 9.4 Mapping statuses

| Status | Meaning |
|---|---|
| `mapped` | Exactly one declared component matches |
| `unmapped` | No declared component matches |
| `ambiguous` | More than one declared component matches |

Every mapping reports:

- The path.
- Matching components.
- Matching rules.
- Map version.
- `provenance: declared`.
- A warning where applicable.

### 9.5 Renames

For detected renames, the collector maps both the previous and destination paths.

Both paths are checked against the same supplied map.

This does not reconstruct historical ownership.

### 9.6 No component map

When no map is supplied:

- `component_mapping` is null.
- `old_path_component_mapping` is null.
- `component_map_version` is null.

Configuration comparison must remain independent of component mapping.

## 10. Configuration Comparison

### 10.1 Purpose

File classification can say:

    A configuration file changed.

Configuration comparison adds a more specific observation:

    PAYMENT_TIMEOUT changed from 5 to 1.

This is a source-code observation. It does not establish the value used by a running deployment.

### 10.2 Current supported settings

- `PAYMENT_TIMEOUT`
- `RETRIES`

Extraction method:

    python_numeric_literals_v1

### 10.3 Extraction rules

The reader uses Python’s syntax tree.

It supports direct top-level assignments and annotated assignments for the approved setting names.

Accepted values are:

- Non-negative integers.
- Non-negative finite floating-point numbers.

Booleans are not accepted as numeric settings.

The reader does not execute configuration code.

### 10.4 Value statuses

Each setting has an old and new value record.

| Status | Meaning |
|---|---|
| `known` | A supported numeric literal was extracted |
| `not_declared` | No supported top-level declaration was found |
| `unsupported` | A declaration exists, but its expression or value is unsupported |

Unknown values use null. They are not replaced with zero.

### 10.5 Comparison statuses

| Status | Meaning |
|---|---|
| `changed` | Both values are known and different |
| `unchanged` | Both values are known and equal |
| `unresolved` | At least one value is not known |

Example:

```json
{
  "setting": "PAYMENT_TIMEOUT",
  "old": {
    "status": "known",
    "value": 5
  },
  "new": {
    "status": "known",
    "value": 1
  },
  "comparison_status": "changed"
}
```

### 10.6 Dynamic values

Example:

```python
PAYMENT_TIMEOUT = int(os.getenv("PAYMENT_TIMEOUT"))
```

The reader does not evaluate the environment lookup.

The value is reported as unsupported and the comparison is unresolved.

### 10.7 Integration into the Git collector

The integrated configuration comparison currently supports:

- Modified files.
- Non-binary files.
- Files named exactly `settings.py` or `config.py`.
- Reading the same path from both commits.

Other configuration formats and change types are not yet interpreted.

### 10.8 File-level configuration statuses

| Status | Meaning |
|---|---|
| `not_applicable` | Neither path is classified as configuration |
| `unsupported` | The file is configuration-related, but outside current support |
| `error` | Reading or parsing the configuration failed |
| `compared` | The supported comparison completed |

A file-level status of `compared` does not mean all setting values are known. Individual settings can still be unresolved.

### 10.9 Configuration limits

The reader does not resolve:

- Environment variables.
- Imported values.
- Function calls.
- Computed expressions.
- Conditional assignments.
- Runtime overrides.
- Deployment-specific configuration.

It does not provide complete Python execution semantics. Later mutation or other unsupported statements can affect runtime values.

## 11. Interpreting Git Results

### 11.1 Added files

An added text file can have:

- Added lines.
- No old changed lines.
- New changed lines.

### 11.2 Deleted files

A deleted text file can have:

- Deleted lines.
- Old changed lines.
- No new changed lines.

A dependency-analysis stage using only the new version cannot inspect deleted lines there. It needs a file-level fallback or an old-version graph.

### 11.3 Renamed files

Git can report a detected rename such as:

    R100

In the verified example, this represents a rename with identical content.

A rename can have zero added and deleted lines.

Rename detection is based on Git’s comparison, not an application-level event log.

### 11.4 Binary files

For binary files:

- Line counts are null.
- Changed line locations are null.
- `is_binary` is true.
- A note explains that line locations are unavailable.

Null does not mean zero.

### 11.5 Identical commits

Comparing a commit with itself should produce:

```json
{
  "changed_files": [],
  "changed_file_count": 0
}
```

### 11.6 Committed changes only

The comparison reads the selected commits.

It does not currently collect uncommitted working-directory changes.

## 12. Manual Verification

These checks were run locally. Some were completed before later features were added, as noted below.

### 12.1 Repository information

Repository:

    C:\Users\pc\FailureLens

Observed HEAD:

    74fa0ba3e4977d34ae2adac5912c6d1c1b9d6f82

Observed commit message:

    chore: remove odysseus configuration and mockup files

Observed committer timestamp:

    2026-11-09T23:29:26+02:00

Result: Passed.

### 12.2 Deleted files in FailureLens

Compared:

    4326a3ac55a5c2704e4fccd6514fa7e6fa2ee1e7
    →
    74fa0ba3e4977d34ae2adac5912c6d1c1b9d6f82

Observed:

| File | Status | Added lines | Deleted lines |
|---|---|---:|---:|
| `.odysseusignore` | deleted | 0 | 15 |
| `.odysseusrules` | deleted | 0 | 15 |
| `failurelens_sidebar_mockup.html` | deleted | 0 | 637 |

Result: Passed for the collector version tested at that stage.

### 12.3 Added and modified files

Test repository:

    C:\Users\pc\P3-collector-test

Compared:

    a55c3cce927ca807f46613139629dba6f5b131a6
    →
    f2aa42c4c01af0204ed1c4dd463c74da6312cd59

Observed:

| File | Status | Added | Deleted | Old changed lines | New changed lines |
|---|---|---:|---:|---|---|
| `payment.py` | added | 2 | 0 | none | 1, 2 |
| `settings.py` | modified | 1 | 1 | 1 | 1 |

Result: Passed.

### 12.4 Rename and binary file

Compared:

    f2aa42c4c01af0204ed1c4dd463c74da6312cd59
    →
    41cbe622b8758e9e6df555ca048a453b24e74257

Observed:

- `payment.py` renamed to `payment gateway.py`.
- Git status: `R100`.
- Added and deleted line counts: zero.
- Changed line lists: empty.
- `sample.bin` reported as an added binary file.
- Binary line counts and locations: null.

Result: Passed before configuration integration.

### 12.5 Identical commits

Compared the test repository’s HEAD with itself.

Observed:

- Empty changed-file list.
- Changed-file count: zero.

Result: Passed before component-map and configuration integration. Repeat against the latest implementation.

### 12.6 File classification

Verified examples covered:

- Code.
- Configuration.
- Dependency.
- Database.
- API.
- Infrastructure.
- Test.
- Documentation.
- Other.

Multiple-category examples were also observed.

Result: Passed for the tested paths.

### 12.7 Standalone component mapping

Verified:

| Path | Result |
|---|---|
| `checkout/settings.py` | Checkout |
| `payment/service.py` | Payment |
| `settings.py` | Checkout |
| `payment gateway.py` | Payment |
| `README.md` | Unmapped, with a warning |

Result: Passed.

Ambiguous ownership has not yet been verified.

### 12.8 Component mapping in the collector

Verified:

- Added `payment.py` mapped to Payment.
- Modified `settings.py` mapped to Checkout.
- Renamed paths both mapped to Payment.
- Binary `sample.bin` remained unmapped.
- Map version was included.

Result: Passed for the tested comparisons.

### 12.9 Standalone configuration comparison

Observed:

| Setting | Old | New | Comparison |
|---|---:|---:|---|
| `PAYMENT_TIMEOUT` | 5 | 1 | changed |
| `RETRIES` | 2 | 2 | unchanged |

Result: Passed.

### 12.10 Configuration comparison in the collector

Ran the added/modified comparison with a component map.

Observed:

- `payment.py`: configuration status `not_applicable`.
- `settings.py`: configuration status `compared`.
- `PAYMENT_TIMEOUT`: known 5 → known 1, changed.
- `RETRIES`: known 2 → known 2, unchanged.
- File classification and component mapping remained present.

Result: Passed.

### 12.11 Configuration integration bug fixed

Initially, configuration comparison was inside the branch used when no component map was supplied.

This caused configuration results to disappear when a map was provided.

The configuration comparison call was moved outside that conditional.

The successful mapped comparison confirms the fix for that example.

A regression check covering both mapped and unmapped execution is still pending.

## 13. Automated Verification

### 13.1 Test file

    tests/test_p3_config_reader.py

Uses Python’s built-in `unittest` module.

### 13.2 Command

    py -m unittest discover -s tests -p "test_p3_config_reader.py" -v

### 13.3 Verified cases

| Test | Expected behavior | Result |
|---|---|---|
| Numeric timeout change | Detect 5 → 1 as a known change | Passed |
| Dynamic expression | Do not evaluate or guess an environment lookup | Passed |
| Missing declaration | Report unknown rather than zero | Passed |

### 13.4 Observed result

    Ran 3 tests in 0.002s

    OK

All three tests passed.

### 13.5 Scope

These tests verify the configuration comparison function using Python source strings.

They do not yet verify:

- Git command execution.
- Complete collector output.
- Configuration comparison with and without a component map.
- Component-map validation.
- Rename or binary handling.

## 14. Current Limitations

1. Only committed versions are compared.
2. Classification uses path rules rather than semantic analysis.
3. Declared ownership is not automatic architecture recovery.
4. The same supplied component map is used for both paths of a rename.
5. Component mapping does not calculate dependency impact.
6. Binary content is not interpreted.
7. Configuration extraction supports only two approved numeric settings.
8. Integrated configuration comparison supports modified `settings.py` and `config.py` files only.
9. Configuration values are static source observations, not runtime values.
10. Database operations are not parsed.
11. Dependency versions are not extracted.
12. Infrastructure changes are not interpreted.
13. Breaking API changes are not detected.
14. Graphify integration is not completed.
15. Model A feature extraction is not completed.
16. Backend API, database storage and export integration are not completed.
17. Automated coverage currently contains only three configuration tests.

## 15. Accuracy Rules

The collector must preserve the following distinctions:

- A changed file is not automatically a risky file.
- A configuration declaration is not proof of the runtime configuration.
- A category is not a semantic explanation.
- Declared ownership is not a dependency relationship.
- An unmapped file must not receive an invented owner.
- An ambiguous mapping must not silently select one owner.
- An unsupported value must not be guessed.
- A missing value must not become zero.
- Binary line counts must not become zero.
- An unchanged file or setting is not proof that the application is safe.
- Configuration observations do not prove a failure’s cause.

## 16. Progress Checklist

### Completed

- [x] Create the change-analysis package.
- [x] Validate the supplied repository root.
- [x] Read HEAD information.
- [x] Resolve selected commit references.
- [x] Collect changed files.
- [x] Collect added and deleted line counts.
- [x] Collect old and new changed-line locations.
- [x] Handle the tested rename example.
- [x] Handle the tested binary example.
- [x] Classify paths with reasons and a method version.
- [x] Load a declared component map.
- [x] Map current and previous paths.
- [x] Compare selected numeric configuration declarations.
- [x] Integrate configuration comparison into the collector.
- [x] Verify integrated configuration output with a component map.
- [x] Add three automated configuration tests.
- [x] Run all three configuration tests successfully.

### Pending

- [ ] Check configuration integration with and without a component map.
- [ ] Repeat identical-commit verification against the latest collector.
- [ ] Test ambiguous ownership.
- [ ] Test invalid component-map inputs.
- [ ] Test unsupported configuration files and change types.
- [ ] Add automated Git collector tests.
- [ ] Integrate the agreed dependency-analysis interface.
- [ ] Agree on Model A feature definitions with Person 5.
- [ ] Implement the agreed feature extraction.
- [ ] Agree on backend integration with Person 2.
- [ ] Provide representative output fixtures for the team.

## 17. Work Log

| Step | Work completed | Verification |
|---|---|---|
| 1 | Created the package and repository reader | Repository information printed successfully |
| 2 | Added commit comparison | Changed-file list printed |
| 3 | Added line counts | Added and deleted counts observed |
| 4 | Added changed-line locations | Old and new line numbers observed |
| 5 | Checked rename and binary handling | Rename and binary outputs matched the fixture |
| 6 | Added file classification | Example paths classified with reasons |
| 7 | Integrated classification | Classification appeared in collector output |
| 8 | Added declared component mapping | Standalone mapping examples passed |
| 9 | Integrated component mapping | Ownership appeared in collector output |
| 10 | Added limited configuration extraction | Timeout and retry values compared |
| 11 | Integrated configuration comparison | Results appeared alongside mapping |
| 12 | Fixed conditional placement | Configuration output appeared when a map was supplied |
| 13 | Added configuration unit tests | All three tests passed |

## 18. Next Step

Verify configuration integration in both execution paths:

1. Run the same commit comparison with a component map.
2. Run it without a component map.
3. Confirm that both outputs include the same configuration comparison.
4. Confirm that only the ownership fields differ as expected.

This checks that configuration extraction does not depend on whether component ownership was requested.