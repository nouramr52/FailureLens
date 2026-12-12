import pandas as pd
from pathlib import Path

# Find the main FailureLens folder
PROJECT_ROOT = Path(__file__).resolve().parents[4]

# Location of your ApacheJIT dataset
DATA_PATH = (
    PROJECT_ROOT
    / "datasets"
    / "model A"
    / "raw"
    / "apachejit_total.csv"
)

# Check if the file exists
if not DATA_PATH.exists():
    raise FileNotFoundError(
        f"Dataset not found: {DATA_PATH}"
    )

# Read the dataset
df = pd.read_csv(DATA_PATH, low_memory=False)

print("\n========== APACHEJIT INSPECTION ==========")

# 1. Number of rows and columns
print("\n1. DATASET SIZE")
print("Rows:", df.shape[0])
print("Columns:", df.shape[1])

# 2. Column names
print("\n2. COLUMN NAMES")
for col in df.columns:
    print("-", col)

# 3. First five records
print("\n3. FIRST FIVE ROWS")
print(df.head().to_string())

# 4. Missing values
print("\n4. MISSING VALUES")
print(df.isnull().sum().to_string())

# 5. Duplicate rows
print("\n5. DUPLICATE ROWS")
print(df.duplicated().sum())

# 6. Data types
print("\n6. DATA TYPES")
print(df.dtypes.to_string())

# 7. Defect label distribution
if "buggy" in df.columns:
    print("\n7. BUGGY LABEL DISTRIBUTION")
    print(df["buggy"].value_counts(dropna=False))

    print("\nBUGGY LABEL PERCENTAGES")
    print(
        df["buggy"].value_counts(
            normalize=True,
            dropna=False
        ) * 100
    )
else:
    print("\nColumn 'buggy' not found.")
    print("Available columns:", df.columns.tolist())

# 8. Numerical statistics
print("\n8. NUMERICAL STATISTICS")
print(df.describe().to_string())

print("\nInspection completed successfully!")