"""Prepare a backend bundle without contacting the API or database."""

import argparse
import json
from pathlib import Path
from uuid import UUID

from .component_mapper import (
    load_component_map,
    map_file_to_component,
)


def build_analysis_bundle(
    collection: dict,
    project_id: str,
    component_map: dict | None = None,
) -> dict:
    """Arrange collected observations into the backend bundle format."""

    project_id = str(UUID(project_id))

    if collection.get("status") != "success":
        raise ValueError("Input must be successful collector CLI output.")

    base_commit = collection["base_commit"]
    head_commit = collection["head_commit"]
    changed_files = collection["changed_files"]

    configuration_details = []
    dependency_details = []
    components = []
    changed_owner_names = set()

    warnings = [
        "Static source observations only; not runtime evidence.",
        "Snapshot is partial; full runtime configuration was not collected.",
        "Dependency impact has not been calculated.",
        "Relationships and hypotheses are not exported.",
    ]

    if component_map is not None:
        if collection.get("component_map_version") != component_map["map_version"]:
            raise ValueError(
                "The supplied map version must match the collector output."
            )

        names = set()

        for component in component_map["components"]:
            name = component["name"].strip()

            if name in names:
                raise ValueError(
                    f"Backend requires unique component names: {name}"
                )

            names.add(name)

            components.append({
                "name": name,
                "path_mapping": {
                    "declared_component_id": component["id"],
                    "path_prefixes": component.get("path_prefixes", []),
                    "files": component.get("files", []),
                    "map_version": component_map["map_version"],
                    "provenance": "declared",
                },
            })
    else:
        warnings.append(
            "No component map supplied to exporter; no component links exported."
        )

    for file in changed_files:
        path = file["path"]

        configuration = file.get("configuration_comparison")
        dependency = file.get("dependency_comparison")

        if configuration is not None:
            configuration_details.append({
                "path": path,
                "result": configuration,
            })

        if dependency is not None:
            dependency_details.append({
                "path": path,
                "result": dependency,
            })

        if component_map is not None:
            # Check both paths for a rename against the supplied map.
            path_mappings = [
                ("component_mapping", path),
            ]

            if file.get("old_path") is not None:
                path_mappings.append(
                    ("old_path_component_mapping", file["old_path"])
                )

            for mapping_field, mapped_path in path_mappings:
                mapping = map_file_to_component(
                    mapped_path,
                    component_map,
                )

                # Version labels alone cannot establish that maps are equal.
                if file.get(mapping_field) != mapping:
                    raise ValueError(
                        f"Ownership differs from saved collection: {mapped_path}. "
                        "Regenerate the collection with the supplied map."
                    )

                if mapping["mapping_status"] == "mapped":
                    changed_owner_names.add(
                        mapping["matches"][0]["component_name"].strip()
                    )
                else:
                    warnings.append(
                        f"{mapped_path}: ownership is "
                        f"{mapping['mapping_status']}; no owner selected."
                    )

        for label, comparison in (
            ("configuration", configuration),
            ("dependency", dependency),
        ):
            if comparison is None:
                warnings.append(
                    f"{path}: {label} comparison is unavailable."
                )
            elif comparison["status"] in {"unsupported", "error"}:
                warnings.append(
                    f"{path}: {label} comparison is "
                    f"{comparison['status']}."
                )

    if changed_owner_names:
        warnings.append(
            "affected_component_names contains declared owners of changed "
            "paths only, not a calculated dependency blast radius."
        )

    return {
        "project_id": project_id,
        "change_set": {
            "base_commit": base_commit,
            "head_commit": head_commit,
            "changed_files": changed_files,
            "change_kind": "collected_git_changes",
            "diff_details": {
                "configuration_observations": configuration_details,
                "dependency_observations": dependency_details,
                "component_map_version": collection.get(
                    "component_map_version"
                ),
                "component_selection_scope": (
                    "declared_changed_path_owners_only"
                    if component_map is not None
                    else "not_exported"
                ),
            },
        },
        "snapshot": {
            "commit_id": head_commit,
            "config": {},
            "missing_fields": [
                "full_effective_runtime_configuration",
            ],
        },
        "components": components,
        "relationships": [],
        "affected_component_names": sorted(changed_owner_names),
        "reasons": [
            f"Collected {len(changed_files)} changed file(s) "
            "between the selected commits."
        ],
        "warnings": warnings,
        "hypotheses": [],
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Export saved collector output as a backend bundle."
    )
    parser.add_argument("--input", required=True)
    parser.add_argument("--project-id", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--component-map")
    args = parser.parse_args()

    try:
        collection = json.loads(
            Path(args.input).read_text(encoding="utf-8-sig")
        )

        component_map = (
            load_component_map(args.component_map)
            if args.component_map is not None
            else None
        )

        bundle = build_analysis_bundle(
            collection,
            args.project_id,
            component_map,
        )

        Path(args.output).write_text(
            json.dumps(bundle, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )

    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f"Export failed: {exc}")
        return 1

    print(f"Bundle saved to: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())