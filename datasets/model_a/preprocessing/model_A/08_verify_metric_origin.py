import zipfile
from pathlib import Path

import numpy as np
import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parents[4]

BASE_DIR = PROJECT_ROOT / "datasets" / "model A"

ZIP_PATH = BASE_DIR / "raw" / "apachejit_dataset_replication.zip"

TOTAL_PATH = BASE_DIR / "raw" / "apachejit_total.csv"

FEATURES = [
    "la", "ld", "nf", "nd", "ns",
    "ent", "ndev", "age", "nuc",
    "aexp", "arexp", "asexp"
]

# Load original metrics from ZIP
with zipfile.ZipFile(ZIP_PATH) as archive:
    with archive.open(
        "apachejit/data/apache_metrics_kamei.csv"
    ) as file:
        metrics = pd.read_csv(file)

# Load final ApacheJIT dataset
total = pd.read_csv(TOTAL_PATH)

print("=" * 55)
print("VERIFYING ORIGINAL METRIC VALUES")
print("=" * 55)

print("\nOriginal metrics records:", len(metrics))
print("Final ApacheJIT records:", len(total))

# Check whether commit IDs are unique in each file
print(
    "\nDuplicate metric commit IDs:",
    metrics.duplicated(["commit_id"]).sum()
)

print(
    "Duplicate final commit IDs:",
    total.duplicated(["commit_id"]).sum()
)

# Compare using commit ID
merged = total[
    ["commit_id"] + FEATURES
].merge(
    metrics[["commit_id"] + FEATURES],
    on="commit_id",
    how="left",
    suffixes=("_final", "_original"),
    indicator=True
)

print("\nMerged records:", len(merged))

missing = (merged["_merge"] == "left_only").sum()

print("Final records without matching metrics:", missing)

# Compare feature values
for feature in FEATURES:

    final_values = merged[f"{feature}_final"]
    original_values = merged[f"{feature}_original"]

    matches = np.isclose(
        final_values,
        original_values,
        equal_nan=True
    )

    mismatches = (~matches).sum()

    print(f"{feature}: {mismatches} mismatches")

print("\nVerification complete!")