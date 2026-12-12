import json
from pathlib import Path

import pandas as pd

# ==========================================
# 1. FOLDERS
# ==========================================

PROJECT_ROOT = Path(__file__).resolve().parents[4]

BASE_DIR = PROJECT_ROOT / "datasets" / "model A"

RAW_DIR = BASE_DIR / "raw"
PROCESSED_DIR = BASE_DIR / "processed"
REPORTS_DIR = BASE_DIR / "reports"

PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
REPORTS_DIR.mkdir(parents=True, exist_ok=True)

# ==========================================
# 2. FEATURES AND TARGET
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

METADATA = [
    "commit_id",
    "project",
    "year",
    "author_date"
]

TARGET = "buggy"

OUTPUT_COLUMNS = METADATA + FEATURES + [TARGET]

# ==========================================
# 3. LOAD COMPLETE DATASET
# ==========================================

DATA_PATH = RAW_DIR / "apachejit_total.csv"

df = pd.read_csv(DATA_PATH, low_memory=False)

print("Original dataset:", df.shape)

# ==========================================
# 4. VALIDATE COLUMNS
# ==========================================

missing_columns = set(OUTPUT_COLUMNS) - set(df.columns)

if missing_columns:
    raise ValueError(
        f"Missing columns: {missing_columns}"
    )

# Check missing values
if df[OUTPUT_COLUMNS].isna().any().any():
    raise ValueError("Dataset contains missing values.")

# Check duplicate commit identities
if df.duplicated(["project", "commit_id"]).any():
    raise ValueError("Duplicate commit identities found.")

# ==========================================
# 5. CONVERT TARGET
# ==========================================

# Convert True/False to 1/0
df[TARGET] = df[TARGET].astype(int)

# ==========================================
# 6. SORT CHRONOLOGICALLY
# ==========================================

df = df.sort_values(
    by=["author_date", "project", "commit_id"]
).reset_index(drop=True)

# ==========================================
# 7. SPLIT DATASETS BY YEAR
# ==========================================

train = df[df["year"] <= 2014].copy()

validation = df[
    df["year"].between(2015, 2016)
].copy()

test = df[
    df["year"].between(2017, 2019)
].copy()

# ==========================================
# 8. VERIFY NO OVERLAP
# ==========================================

def get_commit_keys(data):
    return set(
        zip(data["project"], data["commit_id"])
    )

train_keys = get_commit_keys(train)
val_keys = get_commit_keys(validation)
test_keys = get_commit_keys(test)

assert train_keys.isdisjoint(val_keys)
assert train_keys.isdisjoint(test_keys)
assert val_keys.isdisjoint(test_keys)

# ==========================================
# 9. SELECT FINAL COLUMNS
# ==========================================

train = train[OUTPUT_COLUMNS]
validation = validation[OUTPUT_COLUMNS]
test = test[OUTPUT_COLUMNS]

# ==========================================
# 10. SAVE DATASETS
# ==========================================

train.to_csv(
    PROCESSED_DIR / "train.csv",
    index=False
)

validation.to_csv(
    PROCESSED_DIR / "validation.csv",
    index=False
)

test.to_csv(
    PROCESSED_DIR / "test.csv",
    index=False
)

# ==========================================
# 11. DATASET SUMMARY
# ==========================================

def summarize(data):
    return {
        "records": len(data),
        "buggy": int(data[TARGET].sum()),
        "non_buggy": int((data[TARGET] == 0).sum()),
        "buggy_percentage": round(
            data[TARGET].mean() * 100, 2
        ),
        "first_year": int(data["year"].min()),
        "last_year": int(data["year"].max())
    }

report = {
    "dataset": "ApacheJIT",
    "task": "Commit-level defect prediction",
    "features": FEATURES,
    "target": TARGET,
    "excluded_from_model": [
        "commit_id",
        "project",
        "year",
        "author_date",
        "fix"
    ],
    "split_strategy": {
        "training": "2003-2014",
        "validation": "2015-2016",
        "testing": "2017-2019"
    },
    "training": summarize(train),
    "validation": summarize(validation),
    "testing": summarize(test)
}

with open(
    REPORTS_DIR / "preprocessing_report.json",
    "w",
    encoding="utf-8"
) as f:
    json.dump(report, f, indent=4)

# ==========================================
# 12. PRINT RESULTS
# ==========================================

print("\n" + "=" * 50)
print("MODEL A — DATASET PREPARATION COMPLETE")
print("=" * 50)

print("\nTRAINING:")
print(summarize(train))

print("\nVALIDATION:")
print(summarize(validation))

print("\nTESTING:")
print(summarize(test))

print("\nFeatures selected:", len(FEATURES))

print("\nSaved successfully!")
print("train.csv")
print("validation.csv")
print("test.csv")
print("preprocessing_report.json")