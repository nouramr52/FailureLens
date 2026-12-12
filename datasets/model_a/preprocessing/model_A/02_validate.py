import pandas as pd
from pathlib import Path

# Main project directory
PROJECT_ROOT = Path(__file__).resolve().parents[4]

RAW_DIR = PROJECT_ROOT / "datasets" / "model A" / "raw"

total_path = RAW_DIR / "apachejit_total.csv"
train_path = RAW_DIR / "apachejit_train.csv"

# Load datasets
total = pd.read_csv(total_path, low_memory=False)
train = pd.read_csv(train_path, low_memory=False)

print("=" * 55)
print("MODEL A — DATA VALIDATION")
print("=" * 55)

# 1. Dataset sizes
print("\n1. DATASET SIZES")
print("Total dataset:", total.shape)
print("Provided train dataset:", train.shape)

# 2. Project distribution
print("\n2. PROJECT DISTRIBUTION")
print("Number of projects:", total["project"].nunique())
print(total["project"].value_counts().to_string())

# 3. Duplicate commit IDs
print("\n3. DUPLICATE COMMIT IDENTITIES")

duplicates = total.duplicated(
    subset=["project", "commit_id"]
)

print("Duplicate project/commit pairs:", duplicates.sum())

# 4. Conflicting labels
print("\n4. CONFLICTING LABELS")

conflicts = (
    total.groupby(["project", "commit_id"])["buggy"]
    .nunique()
)

print(
    "Commits with conflicting labels:",
    (conflicts > 1).sum()
)

# 5. Negative feature values
print("\n5. NEGATIVE FEATURE VALUES")

features = [
    "la", "ld", "nf", "nd", "ns",
    "ent", "ndev", "age", "nuc",
    "aexp", "arexp", "asexp"
]

for col in features:
    negatives = (total[col] < 0).sum()
    print(f"{col}: {negatives}")

# 6. Validate timestamps
print("\n6. TIMESTAMP VALIDATION")

dates = pd.to_datetime(
    total["author_date"],
    unit="s",
    errors="coerce",
    utc=True
)

print("Invalid timestamps:", dates.isna().sum())
print("Earliest commit:", dates.min())
print("Latest commit:", dates.max())

# 7. Check train columns
print("\n7. TRAINING DATASET COLUMNS")

print("Total columns:", total.columns.tolist())
print("Train columns:", train.columns.tolist())

# 8. Check training records against total
print("\n8. TRAIN/TOTAL OVERLAP")

if {"project", "commit_id"}.issubset(train.columns):
    total_ids = set(
        zip(total["project"], total["commit_id"])
    )

    train_ids = set(
        zip(train["project"], train["commit_id"])
    )

    print("Unique train commits:", len(train_ids))
    print(
        "Train commits present in total:",
        len(train_ids & total_ids)
    )
    print(
        "Train commits missing from total:",
        len(train_ids - total_ids)
    )
else:
    print(
        "Training dataset does not contain both "
        "project and commit_id."
    )

# 9. Label distribution in training set
print("\n9. TRAINING LABEL DISTRIBUTION")

if "buggy" in train.columns:
    print(train["buggy"].value_counts(dropna=False))

print("\nValidation completed successfully!")