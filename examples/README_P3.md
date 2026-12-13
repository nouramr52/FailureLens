# P3 — Example Change-Analysis Results

## What are these files?

These JSON files contain example results produced by the P3 collector.

They use a small test repository, not production data.

Teammates can read them without having that repository installed.

## Example 1: Code and Configuration Changes

File: `p3_change_collection_example.json`

Contains:
- An added payment.py file.
- A modified settings.py file.
- Declared ownership: Payment and Checkout.
- PAYMENT_TIMEOUT changing from 5 to 1.
- RETRIES remaining 2.
- File categories, line counts and changed-line locations.

The dependency_comparison fields are not_applicable because these
changed files are not dependency manifests.

## Example 2: Dependency-Version Change

File: `p3_dependency_change_example.json`

Contains:
- One modified requirements.txt file.
- requests changing from 2.31.0 to 2.32.0.
- urllib3 remaining at 2.0.7.
- One added and one deleted line.

This example was collected without a component map.
Its ownership fields and component_map_version are therefore null.

The versions are test fixtures, not recommendations.

## For Person 1 — Frontend

Use the examples to understand the fields your screen can display:

- Base and head commit IDs.
- Changed file paths and statuses.
- Added and deleted line counts.
- File categories.
- Component ownership and warnings.
- Configuration changes.
- Dependency-version changes.

Preserve uncertainty:
- null does not mean zero.
- Unmapped ownership does not mean no impact.
- Ambiguous ownership must show the conflict.
- Unresolved comparisons do not mean unchanged.
- Unsupported means the collector cannot interpret that case yet.

Label screens using these files as example data.
Connect them to real backend responses later.

## For Person 2 — Backend

The collector entry point is:

    src.change_analysis.git_reader.get_changed_files

Arguments:
- repo_path: application repository root.
- base_commit: older committed version.
- head_commit: newer committed version.
- component_map_path: optional declared ownership map.

The function returns a dictionary.
The command-line wrapper adds the top-level success status.

Configuration and dependency comparison run independently of
whether an ownership map is supplied.

These examples describe the current collector output.
They are not the final API or database contract.
Agree on those contracts before integration.

## Ownership Maps

`p3_component_map.json`:
Normal ownership rules for the test application.

`p3_component_map_ambiguous.json`:
Deliberately conflicting rules.
Both Checkout and Payment claim settings.py.

These files declare ownership, not service dependencies.

## Important Limits

- repository_path refers to the original local test machine.
- Commit IDs belong to the test repository.
- Configuration values are source declarations, not runtime values.
- Dependency versions are declarations, not installed versions.
- Version changes do not prove incompatibility or failure risk.
- Detailed comparisons support limited formats and change types.
- These examples contain no risk predictions, dependency impact,
  staging experiments or root-cause diagnoses.

## Automated Tests

From the FailureLens repository root, run:

    py -m unittest discover -s tests -p "test_p3_*.py" -v

The latest observed run passed 15 tests.
The Git integration tests use temporary repositories.