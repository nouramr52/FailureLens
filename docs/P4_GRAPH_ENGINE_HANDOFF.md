# P4 → P3: Graph engine handoff

From Person 4 (graph engine and experiments) to Person 3 (change collection). It answers the five questions in `docs/P3_INTEGRATION_GUIDE.md` ("Person 4 — Dependency-Analysis Handoff") and section 23.2 of `docs/P3_CHANGE_ANALYSIS.md`.

Everything marked **verified** was run on a demo-shop copy (commit with `checkout/config.py` 5.0 → 1.0) with `graphifyy` 0.9.129. Regression tests: `tests/test_engine_demo_shop.py` (8 tests). They also pin the known limitations, so a change in engine behaviour shows up there.

## 1. Setup

```powershell
python -m pip install -U -r requirements.txt
```

- `graphifyy` stays unpinned on purpose: the team uses the latest release. The PyPI name has two y's; the import name is `graphify`.
- Use `src/engine/cli.py`. `extension/engine/` is the copy bundled with the VS Code extension. Today the two copies match.

## 2. Interface: two CLI commands, JSON on stdout

Call these as subprocesses and parse the **last line** of stdout as JSON. Always check `status` first.

### Build the graph

```powershell
python src/engine/cli.py init <repo_path>
```

- Reads the files **currently on disk** in `<repo_path>`. It does not read Git objects.
- Writes `<repo_path>/.failurelens/graph.json`, `graph.html` and `KNOWLEDGE_REPORT.md`.
- Output: `{"status": "success", "nodes", "edges", "communities", "criticalNodes", "graphJson", "builtAtCommit", "workingTreeClean", "dirtyPaths", ...}`, or `{"status": "error", "message"}`.
- Verified on demo-shop: 76 nodes and 124 edges. It contains functions from both `checkout/` and `payment/`.

### Ask what a change affects

```powershell
python src/engine/cli.py affected <repo_path> [--lines <lines.json>] <changed_path> [<changed_path> ...]
```

- `changed_path` values are repository-relative and use forward slashes, as in your `changed_files[].path`.
- `--lines` is optional. It is a JSON file mapping `{path: [new-version line numbers]}`, which is your `new_changed_lines`. With it, only the symbols on those lines are treated as modified. Without it, the whole file is treated as modified.
- Output: `{"status": "success", "graphMatch": {path: true|false}, "affectedComponents": [...], "hypotheses": [...], "recommendedTests": [...]}`.
- Each affected component has `filePath`, `line`, `level` (`DIRECT`/`HIGH`/`MEDIUM`/`LOW`), `isModified`, `viaRelation` (`modified`, `calls`, `imports`, …), `depth`, `nodeId` and `label`.
- If `init` has not been run: `{"status": "error", "message": "Knowledge graph not initialized. Run init first."}`.

## 3. Matching a graph to the analysed repository and commit

- **Verified:** `graph.json` records:
  - `built_at_commit`: the repo's `HEAD` when the graph was built;
  - `built_from_clean_tree`: `true`, `false`, or `null` when the folder isn't a Git repo;
  - `graph.graphify_version`.
- `init` reports the same as `builtAtCommit`, `workingTreeClean` and `dirtyPaths`. A dirty tree is **flagged, not refused**, because the VS Code extension builds graphs of work in progress on purpose.
- Why it matters: the files come from the working tree, so `built_at_commit` only describes what was scanned when `built_from_clean_tree` is `true`.

**Agreement proposed:**

1. Build the graph for the **head commit** in a clean checkout of that commit, for example `git worktree add <tmp> <head_commit>`, and run `init` there.
2. Before calling `affected`, P3 checks that `graph.json.built_at_commit == head_commit` **and** `built_from_clean_tree` is `true`. Otherwise report `graph_status: "mismatch"` and do not use the result.

## 4. Deleted files and old-version lines

- The graph only describes the head version. **Never pass `old_changed_lines` or a deleted file's lines into it.** Your guide already says this, and it is correct.
- For `status: deleted`, pass the path without `--lines`. See section 5 for what comes back.
- Impact of deleted code (who used to call it) needs a graph of the base commit. That is out of scope for the demo. Report it as `unsupported`.

## 5. Renames and unmatched files — read this before trusting results

A file with no graph nodes still comes back as one `DIRECT` / `modified` component, and gets the generic hypothesis "Behavioral Regression in Dependent Callers". **Use `graphMatch` to tell these apart.**

| Input | What came back |
| :--- | :--- |
| `README.md` (not code) | 1 component, `serviceName: "Core Service"` (guessed) |
| `checkout/deleted_old.py` (does not exist) | 1 component, `serviceName: "Checkout"` (guessed) |
| `payment/app.py` (real code) | 13 components, all inside `payment/app.py`. **No Checkout component.** |

`affected` now returns `graphMatch`, for example `{"checkout/config.py": true, "README.md": false}`. For any path with `false`:
- ignore its components;
- report it as `graph_status: "unmatched"`;
- **never treat it as "no impact".**

- **Renames:** pass the new path (`changed_files[].path`). The old path is not in a head graph.

## 6. What the engine does NOT give you (use your own records)

1. **The Checkout → Payment HTTP link is not detected.** Checkout calls Payment by URL, and there is no edge between the two services. A Payment change does not show Checkout as affected (table above).
   - Add the link in your component map as a **declared** relationship: `checkout → payment`, type `calls_http`, provenance `declared`.
   - Do not edit `graph.json`, and do not describe the link as detected.
2. **Service labels are guessed.** `serviceName` and `community_name` come from path and name heuristics. Use **your declared component map** for ownership. Treat the engine's labels as display hints only.
3. **Configuration is not understood.** The graph does not know that `PAYMENT_TIMEOUT_SECONDS` changed from 5.0 to 1.0. That comes from your config reader.
4. **Engine hypotheses are generic heuristics.** Its titles and categories (for example `REGRESSION`) are not the demo hypothesis. You write the manual one (section 7).
5. **`couplingScore` is a heuristic**, not a measured probability. Symbol `line` spans are approximate. Don't show either as a measurement.

## 7. Items for P3 found while checking your collector

These came from running `get_changed_files` on the demo-shop 5.0 → 1.0 commit:

1. **The timeout change is not detected.** `config_reader.SUPPORTED_SETTINGS` contains `PAYMENT_TIMEOUT`, but demo-shop uses `PAYMENT_TIMEOUT_SECONDS` in `checkout/config.py`. Both settings come back `not_declared`, so the comparison is `unresolved`. Adding `PAYMENT_TIMEOUT_SECONDS` should fix it.
2. **No hypothesis in the bundle** (`hypotheses: []`). P4's experiment needs your manual hypothesis saved through P2:
   - "Checkout may time out when Payment takes longer than 1 second."
   - Conditions, and a proposed test: a 1.5 s delay on the Payment path.

   I need its `hypothesis_id`, plus the `project_id` and `snapshot_id`, to post the ExperimentRun.
3. **No relationships in the bundle** (`relationships: []`). Add the declared Checkout → Payment link from section 6.1.
4. `examples/p3_component_map.json` lists files that are not in demo-shop (`settings.py`, `payment.py`). The folder rules still map correctly, so this is cosmetic.

## 8. Your review questions on the engine

| Your question | Answer / status |
| :--- | :--- |
| Per-file fallback for unmatched files | Confirmed. **Fixed:** the `graphMatch` flag (section 5). |
| Approximate symbol spans | Agreed, treat them as approximate. Use them for locating code, not as exact ranges. Not yet measured by P4. |
| Graph-to-commit matching | **Done:** `built_at_commit` + `built_from_clean_tree`. Use the procedure in section 3. |
| Heuristic coupling scores | Confirmed heuristic (section 6.5). |
| Guessed service labels | Confirmed (section 6.2). Use the declared map. |
| Graph labels vs declared ownership | Keep them separate: `provenance: "declared"` for yours, engine output labelled as `detected`. |

## 9. How P4's experiment relates to your snapshot

Your snapshot says what the **repository** declares. The experiment records what was **running**: git commit, container image IDs, and the timeout reported by Checkout's `/health`. See `experiments/checkout_timeout/README.md`. A mismatch between the two is reported, not hidden.
