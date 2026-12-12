"""Map repository-relative file paths to explicitly declared components."""

import argparse
import json
from pathlib import Path


def normalize_path(file_path: str) -> str:
    """Normalize separators while preserving filename case."""

    normalized = file_path.replace("\\", "/")

    while normalized.startswith("./"):
        normalized = normalized[2:]

    if (
        not normalized
        or normalized.startswith("/")
        or ":" in normalized
        or ".." in normalized.split("/")
    ):
        raise ValueError(
            f"Expected a repository-relative path: {file_path}"
        )

    return normalized


def load_component_map(map_path: str) -> dict:
    """Load and check the initial component-map format."""

    data = json.loads(
        Path(map_path).read_text(encoding="utf-8-sig")
    )

    if not isinstance(data, dict):
        raise ValueError("Component map must be a JSON object.")

    if not isinstance(data.get("map_version"), str):
        raise ValueError("Component map needs a map_version string.")

    components = data.get("components")

    if not isinstance(components, list):
        raise ValueError("components must be a list.")

    seen_ids = set()

    for component in components:
        if not isinstance(component, dict):
            raise ValueError("Each component must be an object.")

        for field in ("id", "name"):
            value = component.get(field)
            if not isinstance(value, str) or not value.strip():
                raise ValueError(
                    f"Each component needs a non-empty {field}."
                )

        if component["id"] in seen_ids:
            raise ValueError(
                f"Duplicate component ID: {component['id']}"
            )
        seen_ids.add(component["id"])

        for field in ("path_prefixes", "files"):
            values = component.get(field, [])

            if not isinstance(values, list) or not all(
                isinstance(value, str) for value in values
            ):
                raise ValueError(f"{field} must be a list of strings.")

            for value in values:
                normalize_path(value)

    return data


def map_file_to_component(file_path: str, component_map: dict) -> dict:
    """Find a declared owner, reporting missing or ambiguous mappings."""

    normalized = normalize_path(file_path)
    matches = []

    for component in component_map["components"]:
        rules = []

        for exact_file in component.get("files", []):
            if normalized == normalize_path(exact_file):
                rules.append(f"Exact file rule: {exact_file}")

        for prefix in component.get("path_prefixes", []):
            folder_prefix = normalize_path(prefix).rstrip("/") + "/"

            if normalized.startswith(folder_prefix):
                rules.append(f"Folder rule: {folder_prefix}")

        if rules:
            matches.append({
                "component_id": component["id"],
                "component_name": component["name"],
                "matched_rules": rules,
            })

    if len(matches) == 1:
        mapping_status = "mapped"
        warning = None
    elif not matches:
        mapping_status = "unmapped"
        warning = "No declared component owns this path."
    else:
        mapping_status = "ambiguous"
        warning = "Multiple components match; ownership needs clarification."

    return {
        "path": file_path,
        "mapping_status": mapping_status,
        "matches": matches,
        "provenance": "declared",
        "map_version": component_map["map_version"],
        "warning": warning,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Map file paths using a declared component map."
    )
    parser.add_argument("--map", required=True)
    parser.add_argument("paths", nargs="+")
    args = parser.parse_args()

    try:
        component_map = load_component_map(args.map)
        results = [
            map_file_to_component(path, component_map)
            for path in args.paths
        ]
    except (OSError, ValueError) as exc:
        print(json.dumps({
            "status": "error",
            "message": str(exc),
        }, indent=2))
        return 1

    print(json.dumps({
        "status": "success",
        "results": results,
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())