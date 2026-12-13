"""Compare explicitly supported numeric Python settings without executing code."""

import argparse
import ast
import json
import math

from .component_mapper import normalize_path


# Only these approved settings may be extracted.
SUPPORTED_SETTINGS = ("PAYMENT_TIMEOUT", "RETRIES")


def extract_settings(source: str) -> dict:
    """Read supported top-level literal assignments."""

    tree = ast.parse(source)
    results = {}

    for name in SUPPORTED_SETTINGS:
        results[name] = {
            "status": "not_declared",
            "value": None,
        }

    for statement in tree.body:
        if isinstance(statement, ast.Assign):
            names = [
                target.id
                for target in statement.targets
                if isinstance(target, ast.Name)
            ]
            expression = statement.value

        elif isinstance(statement, ast.AnnAssign):
            names = (
                [statement.target.id]
                if isinstance(statement.target, ast.Name)
                else []
            )
            expression = statement.value

        else:
            continue

        for name in names:
            if name not in SUPPORTED_SETTINGS:
                continue

            try:
                value = ast.literal_eval(expression)
            except (ValueError, TypeError, SyntaxError):
                results[name] = {
                    "status": "unsupported",
                    "value": None,
                }
                continue

            if (
                type(value) not in (int, float)
                or value < 0
                or (
                    isinstance(value, float)
                    and not math.isfinite(value)
                )
            ):
                results[name] = {
                    "status": "unsupported",
                    "value": None,
                }
                continue

            results[name] = {
                "status": "known",
                "value": value,
            }

    return results


def compare_settings(old_source: str, new_source: str) -> list:
    """Compare supported values, keeping uncertainty explicit."""

    old_settings = extract_settings(old_source)
    new_settings = extract_settings(new_source)
    comparisons = []

    for name in SUPPORTED_SETTINGS:
        old = old_settings[name]
        new = new_settings[name]

        if old["status"] == "known" and new["status"] == "known":
            comparison_status = (
                "unchanged"
                if old["value"] == new["value"]
                else "changed"
            )
        else:
            comparison_status = "unresolved"

        comparisons.append({
            "setting": name,
            "old": old,
            "new": new,
            "comparison_status": comparison_status,
        })

    return comparisons


def main() -> int:
    # CLI-only import keeps the parsing functions independent.
    from .git_reader import (
        GitReaderError,
        get_repository_info,
        resolve_commit,
        run_git,
    )
    from pathlib import Path

    parser = argparse.ArgumentParser(
        description="Compare supported Python settings in two commits."
    )
    parser.add_argument("repo")
    parser.add_argument("--base", required=True)
    parser.add_argument("--head", required=True)
    parser.add_argument("--file", required=True)
    args = parser.parse_args()

    try:
        repository = get_repository_info(args.repo)
        root = Path(repository["repository_path"])
        file_path = normalize_path(args.file)

        base_sha = resolve_commit(root, args.base)
        head_sha = resolve_commit(root, args.head)

        old_source = run_git(
            root, "show", f"{base_sha}:{file_path}"
        )
        new_source = run_git(
            root, "show", f"{head_sha}:{file_path}"
        )

        comparisons = compare_settings(old_source, new_source)

    except (GitReaderError, OSError, ValueError, SyntaxError) as exc:
        print(json.dumps({
            "status": "error",
            "message": str(exc),
        }, indent=2))
        return 1

    print(json.dumps({
        "status": "success",
        "base_commit": base_sha,
        "head_commit": head_sha,
        "path": file_path,
        "extraction_method": "python_numeric_literals_v1",
        "comparisons": comparisons,
    }, indent=2))

    return 0


if __name__ == "__main__":
    raise SystemExit(main())