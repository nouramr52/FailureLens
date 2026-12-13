"""Read and compare simple dependency pins without installing packages."""

import argparse
import json
import re
from pathlib import Path


# Initial support: package-name==numeric.version
# Examples: requests==2.32.0 and urllib3==2.0.7
EXACT_PIN = re.compile(
    r"^([A-Za-z0-9][A-Za-z0-9._-]*)"
    r"\s*==\s*"
    r"([0-9]+(?:\.[0-9]+)*)$"
)


def normalize_package_name(name: str) -> str:
    """Treat hyphens, underscores and dots as equivalent in names."""

    return re.sub(r"[-_.]+", "-", name).lower()


def parse_requirements(source: str) -> dict:
    """Extract supported pins and report unsupported lines."""

    packages = {}
    unsupported_lines = []

    # Windows tools may add a UTF-8 marker at the beginning.
    source = source.removeprefix("\ufeff")

    for line_number, raw_line in enumerate(source.splitlines(), start=1):
        line = raw_line.strip()

        if not line or line.startswith("#"):
            continue

        match = EXACT_PIN.fullmatch(line)

        if match is None:
            unsupported_lines.append(
                {
                    "line": line_number,
                    "reason": "Outside the supported exact-pin format.",
                }
            )
            continue

        package = normalize_package_name(match.group(1))
        version = match.group(2)

        if package in packages:
            # Do not silently choose between repeated declarations.
            packages[package] = {
                "status": "ambiguous",
                "version": None,
            }
        else:
            packages[package] = {
                "status": "known",
                "version": version,
            }

    return {
        "extraction_method": "requirements_exact_numeric_pins_v1",
        "coverage": (
            "partial" if unsupported_lines else "supported_subset"
        ),
        "packages": packages,
        "unsupported_lines": unsupported_lines,
    }


def compare_requirements(old_source: str, new_source: str) -> dict:
    """Compare supported declarations in two requirements sources."""

    old_result = parse_requirements(old_source)
    new_result = parse_requirements(new_source)

    old_packages = old_result["packages"]
    new_packages = new_result["packages"]

    comparisons = []

    for package in sorted(set(old_packages) | set(new_packages)):
        old = old_packages.get(
            package,
            {"status": "not_extracted", "version": None},
        )
        new = new_packages.get(
            package,
            {"status": "not_extracted", "version": None},
        )

        if old["status"] == "known" and new["status"] == "known":
            comparison_status = (
                "unchanged"
                if old["version"] == new["version"]
                else "changed"
            )
        else:
            comparison_status = "unresolved"

        comparisons.append(
            {
                "package": package,
                "old": old,
                "new": new,
                "comparison_status": comparison_status,
            }
        )

    return {
        "extraction_method": "requirements_exact_numeric_pins_v1",
        "old_coverage": old_result["coverage"],
        "new_coverage": new_result["coverage"],
        "old_unsupported_lines": old_result["unsupported_lines"],
        "new_unsupported_lines": new_result["unsupported_lines"],
        "comparisons": comparisons,
    }


def main() -> int:
    """Read a local requirements file or compare committed versions."""

    # Local imports avoid a top-level circular import when the
    # Git collector later imports compare_requirements.
    from .git_reader import (
        GitReaderError,
        get_repository_info,
        resolve_commit,
        run_git,
    )
    from .component_mapper import normalize_path

    parser = argparse.ArgumentParser(
        description="Read dependency pins or compare them across commits."
    )
    parser.add_argument(
        "path",
        help="Requirements file, or repository root when comparing commits.",
    )
    parser.add_argument(
        "--base",
        help="Older commit.",
    )
    parser.add_argument(
        "--head",
        help="Newer commit.",
    )
    parser.add_argument(
        "--file",
        help="Repository-relative requirements.txt path.",
    )
    args = parser.parse_args()

    comparison_requested = any(
        value is not None
        for value in (args.base, args.head, args.file)
    )

    if comparison_requested and not all(
        value is not None
        for value in (args.base, args.head, args.file)
    ):
        parser.error(
            "--base, --head and --file must be supplied together."
        )

    try:
        if comparison_requested:
            repository = get_repository_info(args.path)
            root = Path(repository["repository_path"])

            base_sha = resolve_commit(root, args.base)
            head_sha = resolve_commit(root, args.head)
            file_path = normalize_path(args.file)

            if Path(file_path).name != "requirements.txt":
                raise ValueError(
                    "Commit comparison currently supports "
                    "requirements.txt only."
                )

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

            result = {
                "repository_path": str(root),
                "base_commit": base_sha,
                "head_commit": head_sha,
                "path": file_path,
                **compare_requirements(old_source, new_source),
            }

        else:
            source = Path(args.path).read_text(
                encoding="utf-8-sig"
            )
            result = parse_requirements(source)

    except (GitReaderError, OSError, UnicodeError, ValueError) as exc:
        print(
            json.dumps(
                {"status": "error", "message": str(exc)},
                indent=2,
            )
        )
        return 1

    print(
        json.dumps(
            {"status": "success", **result},
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())