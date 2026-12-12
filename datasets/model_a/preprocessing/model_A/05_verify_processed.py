from pathlib import Path
import numpy as np
import pandas as pd

# ==========================================
# 1. PATHS
# ==========================================

PROJECT_ROOT = Path(__file__).resolve().parents[4]

BASE_DIR = PROJECT_ROOT / "datasets" / "model A"
PROCESSED_DIR = BASE_DIR / "processed"

# ==========================================
# 2. FEATURES
# ==========================================

FEATURES = [
    "la", "ld", "nf", "nd", "ns",
    "ent", "ndev", "age", "nuc",
    "aexp", "arexp", "asexp"
]

METADATA = [
    "commit_id",
    "project",
    "year",
    "author_date"
]

TARGET = "buggy"

EXPECTED_COLUMNS = METADATA + FEATURES + [TARGET]

# ==========================================
# 3. LOAD PROCESSED DATASETS
# ==========================================

datasets = {
    "train": pd.read_csv(PROCESSED_DIR / "train.csv"),
    "validation": pd.read_csv(PROCESSED_DIR / "validation.csv"),
    "test": pd.read_csv(PROCESSED_DIR / "test.csv")
}

EXPECTED_YEARS = {
    "train": (2003, 2014),
    "validation": (2015, 2016),
    "test": (2017, 2019)
}

print("=" * 55)
print("MODEL A — FINAL DATA QUALITY VERIFICATION")
print("=" * 55)

all_keys = {}

# ==========================================
# 4. VERIFY EACH DATASET
# ==========================================

for name, df in datasets.items():

    print(f"\n{'=' * 40}")
    print(f"VERIFYING: {name.upper()}")
    print(f"{'=' * 40}")

    # Check columns
    assert df.columns.tolist() == EXPECTED_COLUMNS, (
        f"{name}: Unexpected columns"
    )
    print("Columns: OK")

    # Check missing values
    assert not df.isna().any().any(), (
        f"{name}: Missing values found"
    )
    print("Missing values: 0")

    # Check duplicate commits
    duplicates = df.duplicated(
        subset=["project", "commit_id"]
    ).sum()

    assert duplicates == 0, (
        f"{name}: Duplicate commits found"
    )
    print("Duplicate commits: 0")

    # Check numerical features
    for feature in FEATURES:
        assert pd.api.types.is_numeric_dtype(df[feature]), (
            f"{name}: {feature} is not numeric"
        )

        assert np.isfinite(df[feature].to_numpy()).all(), (
            f"{name}: {feature} contains infinity or NaN"
        )

        assert (df[feature] >= 0).all(), (
            f"{name}: {feature} contains negative values"
        )

    print("Numerical features: OK")

    # Check target
    assert set(df[TARGET].unique()).issubset({0, 1}), (
        f"{name}: Invalid target labels"
    )
    print("Target labels: OK")

    # Check years
    first_year, last_year = EXPECTED_YEARS[name]

    assert df["year"].between(
        first_year, last_year
    ).all(), (
        f"{name}: Incorrect year range"
    )

    print(f"Year range: {first_year}-{last_year}")

    # Check chronological ordering
    assert df["author_date"].is_monotonic_increasing, (
        f"{name}: Commits are not chronologically sorted"
    )
    print("Chronological ordering: OK")

    # Save commit identities for overlap checking
    all_keys[name] = set(
        zip(df["project"], df["commit_id"])
    )

    print("Records:", len(df))
    print(
        "Buggy percentage:",
        round(float(df[TARGET].mean()) * 100, 2),
        "%"
    )

# ==========================================
# 5. VERIFY NO OVERLAP
# ==========================================

print("\n5. CHECKING DATASET OVERLAP")

assert all_keys["train"].isdisjoint(
    all_keys["validation"]
)

assert all_keys["train"].isdisjoint(
    all_keys["test"]
)

assert all_keys["validation"].isdisjoint(
    all_keys["test"]
)

print("Train / Validation: No overlap")
print("Train / Test: No overlap")
print("Validation / Test: No overlap")

# ==========================================
# 6. VERIFY TOTAL RECORD COUNT
# ==========================================

total_records = sum(
    len(df) for df in datasets.values()
)

assert total_records == 106674, (
    f"Unexpected total record count: {total_records}"
)

print("\nTotal records:", total_records)

print("\n" + "=" * 55)
print("ALL DATA QUALITY CHECKS PASSED!")
print("=" * 55)