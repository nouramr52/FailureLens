import zipfile
from pathlib import Path

import pandas as pd

# ==========================================
# 1. PATHS
# ==========================================

PROJECT_ROOT = Path(__file__).resolve().parents[4]

BASE_DIR = PROJECT_ROOT / "datasets" / "model A"

ZIP_PATH = (
    BASE_DIR
    / "raw"
    / "apachejit_dataset_replication.zip"
)

CUSTOM_TEST_PATH = BASE_DIR / "processed" / "test.csv"

# ==========================================
# 2. LOAD OUR TEST DATASET
# ==========================================

custom_test = pd.read_csv(CUSTOM_TEST_PATH)

# ==========================================
# 3. LOAD ORIGINAL TEST DATASETS FROM ZIP
# ==========================================

with zipfile.ZipFile(ZIP_PATH) as archive:

    with archive.open(
        "apachejit/dataset/apachejit_test_large.csv"
    ) as file:
        original_large = pd.read_csv(file)

    with archive.open(
        "apachejit/dataset/apachejit_test_small.csv"
    ) as file:
        original_small = pd.read_csv(file)

# ==========================================
# 4. PRINT BASIC INFORMATION
# ==========================================

print("=" * 55)
print("APACHEJIT — ORIGINAL VS CUSTOM TEST COMPARISON")
print("=" * 55)

datasets = {
    "Our custom test": custom_test,
    "Original large test": original_large,
    "Original small test": original_small
}

for name, df in datasets.items():

    print(f"\n{name}")
    print("Records:", len(df))
    print("Columns:", len(df.columns))
    print("Years:", sorted(df["year"].unique().tolist()))

    # Handles Boolean and 0/1 targets
    labels = df["buggy"].astype(int)

    print(
        "Buggy percentage:",
        round(labels.mean() * 100, 2),
        "%"
    )

# ==========================================
# 5. COMPARE COMMIT IDENTITIES
# ==========================================

def get_keys(df):
    return set(
        zip(
            df["project"].astype(str),
            df["commit_id"].astype(str)
        )
    )

custom_keys = get_keys(custom_test)
large_keys = get_keys(original_large)
small_keys = get_keys(original_small)

print("\n" + "=" * 55)
print("COMMIT IDENTITY COMPARISON")
print("=" * 55)

print(
    "\nOur test matches original large test:",
    custom_keys == large_keys
)

print(
    "Commits in our test but not original large:",
    len(custom_keys - large_keys)
)

print(
    "Commits in original large but not our test:",
    len(large_keys - custom_keys)
)

print(
    "\nOriginal small test is subset of large:",
    small_keys.issubset(large_keys)
)

print(
    "Original small test is subset of our test:",
    small_keys.issubset(custom_keys)
)

# ==========================================
# 6. CHECK LABEL AGREEMENT
# ==========================================

custom_labels = custom_test[
    ["project", "commit_id", "buggy"]
].copy()

large_labels = original_large[
    ["project", "commit_id", "buggy"]
].copy()

custom_labels["buggy"] = (
    custom_labels["buggy"].astype(int)
)

large_labels["buggy"] = (
    large_labels["buggy"].astype(int)
)

merged = custom_labels.merge(
    large_labels,
    on=["project", "commit_id"],
    suffixes=("_custom", "_original")
)

label_mismatches = (
    merged["buggy_custom"]
    != merged["buggy_original"]
).sum()

print("\n" + "=" * 55)
print("LABEL COMPARISON")
print("=" * 55)

print("Matching commit records:", len(merged))
print("Different buggy labels:", label_mismatches)

print("\nComparison complete!")