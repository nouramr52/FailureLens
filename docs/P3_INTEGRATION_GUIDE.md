# P3 Collector — Integration Guide

## What P3 provides

The collector compares two commits in an application repository.

It returns:
- Changed files and their statuses.
- Added/deleted line counts.
- Old/new changed-line locations.
- File categories.
- Optional declared component ownership.
- Supported configuration comparisons.
- Supported dependency-version comparisons.

It does not calculate failure probability or prove failure causes.

## Person 2 — Calling the Collector

Call the Python function directly from the backend:

```python
from src.change_analysis.git_reader import (
    GitReaderError,
    get_changed_files,
)

try:
    result = get_changed_files(
        repo_path=application_repository_path,
        base_commit=older_commit,
        head_commit=newer_commit,
        component_map_path=ownership_map_path,
    )
except (GitReaderError, OSError, ValueError) as exc:
    # Convert this into the backend's agreed error response.
    # Avoid returning private filesystem details to users.
    raise
```

The variable names above represent values supplied by the backend.

component_map_path is optional. Use None when no map is available.

Important:
- repo_path must exist on the machine running the backend.
- A path from the user's laptop is not automatically accessible
  to a backend running on another machine.
- Repository access and preparation belong to the backend workflow.
- The backend must control which repository paths it permits.
- The function returns a dictionary.
- The CLI adds the top-level success status; the function does not.
- Final endpoint and database fields still need team agreement.

## Person 1 — Displaying the Results

Use:
- changed_files for the file list.
- status for added, modified, deleted or renamed.
- lines_added and lines_deleted for counts.
- classification.categories for file categories.
- component_mapping for declared ownership.
- configuration_comparison for supported setting changes.
- dependency_comparison for supported version changes.

Display uncertainty:
- null is not zero.
- unmapped means ownership is unknown.
- ambiguous means multiple owners matched.
- unsupported means detailed interpretation is unavailable.
- unresolved does not mean unchanged.

Do not display comparison results as confirmed failure causes.

## Person 4 — Dependency-Analysis Handoff

P3 provides:
- repository_path
- base_commit
- head_commit
- changed_files[].path
- changed_files[].old_path
- changed_files[].status
- changed_files[].old_changed_lines
- changed_files[].new_changed_lines
- changed_files[].is_binary

Before connecting the engine, agree on:
1. The callable engine interface.
2. How the graph is matched to the analysed repository and commit.
3. How deleted files and old-version lines are handled.
4. How renames and unmatched files are reported.
5. How unsupported or incomplete analysis is represented.

Do not pass old-version line numbers into a new-version graph.

A missing graph match must not be interpreted as no impact.

Graph building and engine repairs remain P4's responsibility.

## Person 5 — Model A Handoff

P3 already provides:
- Added/deleted line counts per changed file.
- Changed-file count.
- File paths and change statuses.

These are raw observations, not a complete Model A feature vector.

Before feature extraction, agree on:
- Exact feature names and definitions.
- Whether the prediction unit is one commit or a commit range.
- Which features require repository history.
- Treatment of renames, binaries and unavailable values.
- Required output format.

Do not substitute zero for unavailable features.

Model A's commit-defect prediction must not be presented as
a validated release-failure probability.

## Current Detailed Comparison Support

Configuration:
- Modified settings.py or config.py.
- PAYMENT_TIMEOUT and RETRIES.
- Supported non-negative numeric literals only.

Dependencies:
- Modified requirements.txt.
- Simple exact numeric pins.
- Declared versions only, not installed versions.

Other files can still be listed and classified without detailed
interpretation of their contents.

## Examples and Tests

Examples:
- examples/p3_change_collection_example.json
- examples/p3_dependency_change_example.json

Run tests:

    .\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_p3_*.py" -v

The last observed run passed 15 tests using the earlier Python
environment. Rerun in .venv before claiming that environment passes.