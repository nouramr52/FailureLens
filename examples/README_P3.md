# P3 Change Collection Examples

## Saved collector output

File: `p3_change_collection_example.json`

This is output from a small local test repository.
It is not production data or a completed backend API contract.

The example contains:
- An added payment.py file, owned by Payment.
- A modified settings.py file, owned by Checkout.
- PAYMENT_TIMEOUT changing from 5 to 1.
- RETRIES remaining 2.

The repository_path is the original local test location.
Other teammates do not need that folder to read the example.

## For Person 1 — Frontend

Use the example to display:
- Base and head commit IDs.
- Changed files and their statuses.
- Added/deleted line counts.
- File categories.
- Declared component ownership and warnings.
- Configuration comparisons.

Preserve uncertainty:
- null does not mean zero.
- Unmapped ownership does not mean no impact.
- Unresolved configuration does not mean unchanged.

Any screen using this file must be labelled as example data
until it is connected to the backend.

## For Person 2 — Backend

The Python entry point is:

    src.change_analysis.git_reader.get_changed_files

Arguments:
- repo_path
- base_commit
- head_commit
- component_map_path, optional

The function returns a dictionary.
The command-line wrapper adds the top-level success status.

Agree on API and database fields before integration.
Do not assume the command-line JSON is already the final API contract.

## Component maps

p3_component_map.json:
Normal ownership example for the local test repository.

p3_component_map_ambiguous.json:
Deliberately conflicting ownership example.
Both Checkout and Payment claim settings.py.

These maps declare ownership; they do not describe dependencies.

## Limits

The collector does not yet provide:
- Dependency impact.
- Model A predictions.
- Failure hypotheses.
- Staging results.
- Root-cause diagnoses.