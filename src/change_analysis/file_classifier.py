"""Classify changed file paths using explicit, explainable rules."""

import argparse
import json
from pathlib import PurePosixPath


CODE_EXTENSIONS = {
    ".py", ".js", ".jsx", ".ts", ".tsx",
    ".java", ".go", ".cs", ".rb", ".php",
    ".c", ".cpp", ".h", ".rs",
}

CONFIG_EXTENSIONS = {
    ".json", ".yaml", ".yml", ".toml",
    ".ini", ".cfg", ".conf",
}

DOCUMENTATION_EXTENSIONS = {
    ".md", ".rst",
}

DEPENDENCY_FILES = {
    "requirements.txt",
    "package.json",
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    "poetry.lock",
    "pipfile",
    "pipfile.lock",
    "uv.lock",
    "go.mod",
    "go.sum",
    "pom.xml",
}

COMPOSE_FILES = {
    "compose.yaml",
    "compose.yml",
    "docker-compose.yaml",
    "docker-compose.yml",
}

API_CONTRACT_FILES = {
    "openapi.json",
    "openapi.yaml",
    "openapi.yml",
    "swagger.json",
    "swagger.yaml",
    "swagger.yml",
}

# Initial demo-specific rules. Extend explicitly when needed.
PYTHON_CONFIG_FILES = {
    "settings.py",
    "config.py",
}


def classify_file(file_path: str) -> dict:
    """Return categories and the rule supporting each category."""

    normalized = file_path.replace("\\", "/")
    path = PurePosixPath(normalized)

    name = path.name.lower()
    extension = path.suffix.lower()
    folders = {part.lower() for part in path.parts[:-1]}

    categories = []
    reasons = []

    def add(category: str, reason: str) -> None:
        if category not in categories:
            categories.append(category)
        reasons.append({
            "category": category,
            "reason": reason,
        })

    if extension in CODE_EXTENSIONS:
        add("code", f"Recognized source-code extension: {extension}")

    if extension in CONFIG_EXTENSIONS:
        add(
            "configuration",
            f"Structured/configuration-file extension: {extension}",
        )

    if name in PYTHON_CONFIG_FILES:
        add("configuration", "Explicit Python settings-file name.")

    if name == ".env" or name.startswith(".env."):
        add(
            "configuration",
            "Environment-file name; values must not be collected here.",
        )

    if (
        name in DEPENDENCY_FILES
        or (
            name.startswith("requirements")
            and extension == ".txt"
        )
    ):
        add("dependency", "Recognized dependency manifest or lock file.")

    if (
        folders.intersection({"migrations", "migration", "alembic"})
        or extension == ".sql"
        or name == "schema.prisma"
    ):
        add(
            "database",
            "Migration location or database-related file format; "
            "schema operation not interpreted.",
        )

    if name in API_CONTRACT_FILES:
        add("api", "Recognized API contract filename.")

    if (
        name in COMPOSE_FILES
        or name == "dockerfile"
        or name.startswith("dockerfile.")
        or extension == ".tf"
        or folders.intersection({"k8s", "kubernetes"})
    ):
        add(
            "infrastructure",
            "Recognized deployment/infrastructure path or filename.",
        )

    if (
        folders.intersection({"tests", "test", "__tests__"})
        or name.startswith("test_")
        or name.endswith("_test.py")
        or any(
            marker in name
            for marker in (".test.", ".spec.")
        )
    ):
        add("test", "Recognized test path or filename convention.")

    if (
        extension in DOCUMENTATION_EXTENSIONS
        or "docs" in folders
        or name.startswith("readme")
    ):
        add("documentation", "Recognized documentation path or filename.")

    if not categories:
        add("other", "No supported classification rule matched.")

    return {
        "path": file_path,
        "categories": categories,
        "classification_reasons": reasons,
        "classification_method": "path_rules_v1",
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Classify file paths without reading their contents."
    )
    parser.add_argument(
        "paths",
        nargs="+",
        help="One or more repository-relative file paths.",
    )
    args = parser.parse_args()

    results = [classify_file(path) for path in args.paths]

    print(json.dumps(results, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())