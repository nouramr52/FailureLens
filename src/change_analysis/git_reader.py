"""Read repository information without changing its files or commits."""

import argparse
import json
import re
import subprocess
from pathlib import Path
from .file_classifier import classify_file
from .component_mapper import (
    load_component_map,
    map_file_to_component,
    normalize_path,
)
from .config_reader import compare_settings
from .dependency_reader import compare_requirements


class GitReaderError(Exception):
    """A readable error raised when a Git operation fails."""


def run_git(repo_path: Path, *args: str) -> str:
    """Run Git inside a folder and return its output."""

    try:
        result = subprocess.run(
            ["git", "-C", str(repo_path), *args],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=False,
        )
    except FileNotFoundError as exc:
        raise GitReaderError(
            "Git is not installed or is unavailable in this terminal."
        ) from exc

    if result.returncode != 0:
        message = result.stderr.strip() or "Git command failed."
        raise GitReaderError(message)

    return result.stdout.strip()


def get_repository_info(repo_path: str) -> dict:
    """Validate the supplied repository root and read its latest commit."""

    path = Path(repo_path).expanduser().resolve()

    if not path.is_dir():
        raise GitReaderError(f"Folder does not exist: {path}")

    # Git can otherwise silently use a repository in a parent folder.
    root_text = run_git(path, "rev-parse", "--show-toplevel")
    root = Path(root_text).resolve()

    if root != path:
        raise GitReaderError(
            f"The supplied folder is not the repository root. "
            f"Git found the repository at: {root}"
        )

    commit_sha = run_git(root, "rev-parse", "--verify", "HEAD^{commit}")
    commit_message = run_git(root, "show", "-s", "--format=%s", commit_sha)
    commit_time = run_git(root, "show", "-s", "--format=%cI", commit_sha)

    return {
        "repository_path": str(root),
        "head_commit": commit_sha,
        "commit_message": commit_message,
        "committed_at": commit_time,
    }
def resolve_commit(repo_path: Path, reference: str) -> str:
    """Convert a commit reference into a verified full commit ID."""

    return run_git(
        repo_path,
        "rev-parse",
        "--verify",
        "--end-of-options",
        f"{reference}^{{commit}}",
    )

def get_line_counts(
    repo_path: Path,
    base_sha: str,
    head_sha: str,
) -> dict:
    """Read added/deleted line counts, including detected renames."""

    output = run_git(
        repo_path,
        "diff",
        "--no-ext-diff",
        "--no-textconv",
        "--numstat",
        "--find-renames",
        "-z",
        base_sha,
        head_sha,
        "--",
    )

    fields = output.split("\0")

    if fields and fields[-1] == "":
        fields.pop()

    counts = {}
    index = 0

    while index < len(fields):
        entry = fields[index]
        index += 1

        added, deleted, file_path = entry.split("\t", 2)

        # With -z, a rename has separate old/new path fields.
        if file_path == "":
            old_path = fields[index]
            file_path = fields[index + 1]
            index += 2
        else:
            old_path = None

        is_binary = added == "-" or deleted == "-"

        counts[(old_path, file_path)] = {
            "lines_added": None if is_binary else int(added),
            "lines_deleted": None if is_binary else int(deleted),
            "is_binary": is_binary,
        }

    return counts

def get_changed_line_numbers(
    repo_path: Path,
    base_sha: str,
    head_sha: str,
    file_record: dict,
) -> dict:
    """Find changed lines in the old and new file versions."""

    if file_record["is_binary"]:
        return {
            "old_changed_lines": None,
            "new_changed_lines": None,
            "line_location_note": "Binary file: line locations unavailable.",
        }

    paths = [file_record["path"]]

    if file_record["old_path"] is not None:
        paths.insert(0, file_record["old_path"])

    patch = run_git(
        repo_path,
        "--literal-pathspecs",
        "diff",
        "--no-ext-diff",
        "--no-textconv",
        "--no-color",
        "--unified=0",
        "--find-renames",
        base_sha,
        head_sha,
        "--",
        *paths,
    )

    old_lines = set()
    new_lines = set()

    pattern = re.compile(
        r"^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@"
    )

    for line in patch.splitlines():
        match = pattern.match(line)

        if match is None:
            continue

        old_start = int(match.group(1))
        old_count = int(match.group(2) or "1")
        new_start = int(match.group(3))
        new_count = int(match.group(4) or "1")

        old_lines.update(range(old_start, old_start + old_count))
        new_lines.update(range(new_start, new_start + new_count))

    note = None

    if old_lines and not new_lines:
        note = (
            "Deletion-only change: changed lines exist in the old version. "
            "New-version graph analysis needs a file-level fallback "
            "or an old-version graph."
        )

    return {
        "old_changed_lines": sorted(old_lines),
        "new_changed_lines": sorted(new_lines),
        "line_location_note": note,
    }
def get_configuration_comparison(
    repo_path: Path,
    base_sha: str,
    head_sha: str,
    file_record: dict,
) -> dict:
    """Compare supported modified Python settings files."""

    categories = set(
        file_record["classification"]["categories"]
    )

    old_classification = file_record["old_path_classification"]

    if old_classification is not None:
        categories.update(old_classification["categories"])

    if "configuration" not in categories:
        return {
            "status": "not_applicable",
            "reason": "Neither path is classified as configuration.",
            "comparisons": [],
        }

    if file_record["is_binary"]:
        return {
            "status": "unsupported",
            "reason": "Binary configuration content is not supported.",
            "comparisons": [],
        }

    if file_record["status"] != "modified":
        return {
            "status": "unsupported",
            "reason": (
                "Configuration comparison currently supports modified "
                "files only. Added, deleted and renamed files need "
                "separate handling."
            ),
            "comparisons": [],
        }

    filename = Path(file_record["path"]).name

    if filename not in {"settings.py", "config.py"}:
        return {
            "status": "unsupported",
            "reason": (
                "Only explicitly supported Python settings/config "
                "filenames are handled."
            ),
            "comparisons": [],
        }

    file_path = normalize_path(file_record["path"])

    try:
        old_source = run_git(
            repo_path, "show", f"{base_sha}:{file_path}"
        )
        new_source = run_git(
            repo_path, "show", f"{head_sha}:{file_path}"
        )

        comparisons = compare_settings(old_source, new_source)

    except (GitReaderError, ValueError, SyntaxError) as exc:
        return {
            "status": "error",
            "reason": (
                "Configuration could not be read or parsed: "
                f"{type(exc).__name__}"
            ),
            "comparisons": [],
        }

    return {
        "status": "compared",
        "reason": None,
        "extraction_method": "python_numeric_literals_v1",
        "comparisons": comparisons,
    }

def get_dependency_comparison(
    root: Path,
    base_sha: str,
    head_sha: str,
    file_record: dict,
) -> dict:
    """Compare supported dependency declarations for a changed file."""

    categories = set(file_record["classification"]["categories"])

    old_classification = file_record["old_path_classification"]
    if old_classification is not None:
        categories.update(old_classification["categories"])

    if "dependency" not in categories:
        return {
            "status": "not_applicable",
            "reason": "Neither path is classified as dependency.",
            "comparisons": [],
        }

    if file_record["is_binary"]:
        return {
            "status": "unsupported",
            "reason": "Binary dependency content is not supported.",
            "comparisons": [],
        }

    if file_record["status"] != "modified":
        return {
            "status": "unsupported",
            "reason": (
                "Dependency comparison currently supports modified files only. "
                "Added, deleted and renamed files need separate handling."
            ),
            "comparisons": [],
        }

    file_path = normalize_path(file_record["path"])

    if Path(file_path).name != "requirements.txt":
        return {
            "status": "unsupported",
            "reason": (
                "Only requirements.txt is currently supported "
                "for dependency comparison."
            ),
            "comparisons": [],
        }

    try:
        old_source = run_git(
            root,
            "show",
            f"{base_sha}:{file_path}",
        )
        new_source = run_git(
            root,
            "show",
            f"{head_sha}:{file_path}",
        )

        comparison = compare_requirements(old_source, new_source)

    except (GitReaderError, ValueError, UnicodeError) as exc:
        return {
            "status": "error",
            "reason": (
                "Dependency declarations could not be read or compared: "
                + type(exc).__name__
            ),
            "comparisons": [],
        }

    return {
        "status": "compared",
        "reason": None,
        **comparison,
    }

def get_changed_files(
    repo_path: str,
    base_commit: str,
    head_commit: str,
    component_map_path: str | None = None,
) -> dict:
    """List files changed between two committed versions."""

    repository = get_repository_info(repo_path)
    root = Path(repository["repository_path"])

    component_map = (
        load_component_map(component_map_path)
        if component_map_path is not None
        else None
    )

    base_sha = resolve_commit(root, base_commit)
    head_sha = resolve_commit(root, head_commit)

    line_counts = get_line_counts(root, base_sha, head_sha)

    output = run_git(
        root,
        "diff",
        "--no-ext-diff",
        "--name-status",
        "--find-renames",
        "-z",
        base_sha,
        head_sha,
        "--",
    )

    fields = output.split("\0")

    if fields and fields[-1] == "":
        fields.pop()

    changed_files = []
    index = 0

    status_names = {
        "A": "added",
        "M": "modified",
        "D": "deleted",
        "R": "renamed",
        "C": "copied",
        "T": "type_changed",
    }

    while index < len(fields):
        git_status = fields[index]
        index += 1
        status_code = git_status[0]

        if status_code in {"R", "C"}:
            old_path = fields[index]
            new_path = fields[index + 1]
            index += 2

            file_record = {
                "path": new_path,
                "old_path": old_path,
            }
        else:
            file_record = {
                "path": fields[index],
                "old_path": None,
            }
            index += 1

        # Set these for every change type, including renames.
        file_record["status"] = status_names.get(
            status_code,
            "unknown",
        )
        file_record["git_status"] = git_status

        key = (file_record["old_path"], file_record["path"])
        file_statistics = line_counts.get(key)

        if file_statistics is None:
            raise GitReaderError(
                f"Line counts were not found for: {file_record['path']}"
            )

        file_record.update(file_statistics)

        file_record.update(
            get_changed_line_numbers(
                root,
                base_sha,
                head_sha,
                file_record,
            )
        )

        file_record["classification"] = classify_file(
            file_record["path"]
        )

        file_record["old_path_classification"] = (
            classify_file(file_record["old_path"])
            if file_record["old_path"] is not None
            else None
        )

        if component_map is not None:
            file_record["component_mapping"] = map_file_to_component(
                file_record["path"],
                component_map,
            )

            file_record["old_path_component_mapping"] = (
                map_file_to_component(
                    file_record["old_path"],
                    component_map,
                )
                if file_record["old_path"] is not None
                else None
            )
        else:
            file_record["component_mapping"] = None
            file_record["old_path_component_mapping"] = None

        file_record["configuration_comparison"] = (
            get_configuration_comparison(
                root,
                base_sha,
                head_sha,
                file_record,
            )
        )

        file_record["dependency_comparison"] = (
            get_dependency_comparison(
                root,
                base_sha,
                head_sha,
                file_record,
            )
        )

        # Save the completed record before processing the next file.
        changed_files.append(file_record)

    return {
        "repository_path": str(root),
        "base_commit": base_sha,
        "head_commit": head_sha,
        "changed_files": changed_files,
        "changed_file_count": len(changed_files),
        "component_map_version": (
            component_map["map_version"]
            if component_map is not None
            else None
        ),
    }

def main() -> int:
    parser = argparse.ArgumentParser(
        description="Read repository information or compare two commits."
    )
    parser.add_argument(
        "repo",
        help="Path to the application repository root.",
    )
    parser.add_argument(
        "--base",
        help="Older commit to compare.",
    )
    parser.add_argument(
        "--head",
        help="Newer commit to compare.",
    )

    parser.add_argument(
        "--component-map",
        help="Optional declared component-map JSON file.",
    )
    args = parser.parse_args()

    if args.component_map is not None and args.base is None:
        parser.error("--component-map requires --base and --head.")

    try:
        if args.base is not None:
            result = get_changed_files(
                args.repo,
                args.base,
                args.head,
                component_map_path=args.component_map,
            )
        else:
            result = get_repository_info(args.repo)

    except (GitReaderError, OSError, ValueError) as exc:
        print(
            json.dumps(
                {"status": "error", "message": str(exc)},
                indent=2,
            )
        )
        return 1

    print(json.dumps({"status": "success", **result}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())