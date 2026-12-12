import pandas as pd
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[4]

RAW_DIR = PROJECT_ROOT / "datasets" / "model A" / "raw"

total = pd.read_csv(
    RAW_DIR / "apachejit_total.csv",
    low_memory=False
)

train = pd.read_csv(
    RAW_DIR / "apachejit_train.csv",
    low_memory=False
)

print("=" * 60)
print("MODEL A — TRAIN/TEST SPLIT INVESTIGATION")
print("=" * 60)

# 1. Training years
print("\n1. TRAINING YEAR DISTRIBUTION")

print(
    train["year"]
    .value_counts()
    .sort_index()
    .to_string()
)

# 2. Complete dataset years
print("\n2. COMPLETE DATASET YEAR DISTRIBUTION")

print(
    total["year"]
    .value_counts()
    .sort_index()
    .to_string()
)

# 3. Compare training and total datasets
train_keys = set(
    zip(train["project"], train["commit_id"])
)

total["in_original_train"] = [
    (project, commit) in train_keys
    for project, commit in zip(
        total["project"],
        total["commit_id"]
    )
]

remaining = total[
    ~total["in_original_train"]
].copy()

print("\n3. REMAINING COMMITS")
print("Total:", len(total))
print("Original training:", len(train))
print("Remaining:", len(remaining))

# 4. Remaining years
print("\n4. REMAINING COMMITS BY YEAR")

print(
    remaining["year"]
    .value_counts()
    .sort_index()
    .to_string()
)

# 5. Training label distribution
print("\n5. TRAINING LABEL DISTRIBUTION")

print(
    train["buggy"]
    .value_counts(normalize=True)
    .mul(100)
    .round(2)
)

# 6. Remaining label distribution
print("\n6. REMAINING LABEL DISTRIBUTION")

print(
    remaining["buggy"]
    .value_counts(normalize=True)
    .mul(100)
    .round(2)
)

# 7. Training date range
train_dates = pd.to_datetime(
    train["author_date"],
    unit="s",
    utc=True
)

print("\n7. TRAINING DATE RANGE")
print("Earliest:", train_dates.min())
print("Latest:", train_dates.max())

# 8. Remaining date range
remaining_dates = pd.to_datetime(
    remaining["author_date"],
    unit="s",
    utc=True
)

print("\n8. REMAINING DATE RANGE")
print("Earliest:", remaining_dates.min())
print("Latest:", remaining_dates.max())

# 9. Check overlap with future years
print("\n9. COMMITS FROM 2017 ONWARD")

print(
    "Original training:",
    (train["year"] >= 2017).sum()
)

print(
    "Remaining:",
    (remaining["year"] >= 2017).sum()
)

print("\nSplit investigation completed!")