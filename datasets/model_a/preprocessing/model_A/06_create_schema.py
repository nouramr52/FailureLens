import json
from pathlib import Path

# ==========================================
# 1. PROJECT PATHS
# ==========================================

PROJECT_ROOT = Path(__file__).resolve().parents[4]

BASE_DIR = PROJECT_ROOT / "datasets" / "model A"

PROCESSED_DIR = BASE_DIR / "processed"

# ==========================================
# 2. MODEL A FEATURES
# ==========================================

FEATURES = [
    "la",
    "ld",
    "nf",
    "nd",
    "ns",
    "ent",
    "ndev",
    "age",
    "nuc",
    "aexp",
    "arexp",
    "asexp"
]

# ==========================================
# 3. FEATURE SCHEMA
# ==========================================

schema = {
    "model": "FailureLens Model A",
    "component": "Commit-Level Defect Prediction",
    "dataset": "ApacheJIT",

    "task_type": "Binary Classification",

    "features": FEATURES,

    "target": {
        "column": "buggy",
        "type": "integer",
        "classes": {
            "0": "Non-buggy commit",
            "1": "Buggy commit"
        }
    },

    "metadata": [
        "commit_id",
        "project",
        "year",
        "author_date"
    ],

    "excluded_features": [
        "fix",
        "commit_id",
        "project",
        "year",
        "author_date"
    ],

    "feature_count": len(FEATURES),

    "splits": {
        "train": {
            "file": "train.csv",
            "years": "2003-2014"
        },
        "validation": {
            "file": "validation.csv",
            "years": "2015-2016"
        },
        "test": {
            "file": "test.csv",
            "years": "2017-2019"
        }
    },

    "notes": [
        "Use only the 12 listed numerical features.",
        "Do not use metadata as model inputs.",
        "Do not use the fix column as a feature.",
        "Fit preprocessing transformations on training data only.",
        "Use validation data for model selection.",
        "Keep test data untouched until final evaluation.",
        "Verify feature definitions and prediction-time availability.",
        "Commit defect prediction is not release failure prediction."
    ]
}

# ==========================================
# 4. SAVE SCHEMA
# ==========================================

PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

OUTPUT_PATH = PROCESSED_DIR / "feature_schema.json"

with open(
    OUTPUT_PATH,
    "w",
    encoding="utf-8"
) as file:
    json.dump(schema, file, indent=4)

print("=" * 55)
print("MODEL A — FEATURE SCHEMA CREATED")
print("=" * 55)

print("\nModel:", schema["model"])
print("Component:", schema["component"])
print("Features:", schema["feature_count"])
print("Target:", schema["target"]["column"])

print("\nFeature list:")

for feature in FEATURES:
    print("-", feature)

print("\nSaved successfully:")
print(OUTPUT_PATH)