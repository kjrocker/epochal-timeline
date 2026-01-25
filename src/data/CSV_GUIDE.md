# Working with CSV Files

**IMPORTANT**: Do not load entire CSV files into context. Use command-line tools to inspect and manipulate CSV data efficiently.

## Recommended Tools

**View CSV data:**
```bash
# Pretty-print CSV with aligned columns (csvkit/Python)
csvlook src/data/periods.csv

# View first N rows
head -20 src/data/periods.csv

# View last N rows
tail -20 src/data/periods.csv

# Count rows (excluding header)
tail -n +2 src/data/periods.csv | wc -l
```

**Search and filter:**
```bash
# Search for specific period
grep "Bronze Age" src/data/periods.csv

# Case-insensitive search
grep -i "empire" src/data/periods.csv

# Show matching rows with line numbers
grep -n "Asia" src/data/periods.csv

# Filter by column (e.g., all African periods)
awk -F',' '$6 ~ /Africa/' src/data/periods.csv
```

**Column extraction:**
```bash
# Extract specific columns (e.g., Name and Start date)
cut -d',' -f1,2 src/data/periods.csv

# Get all period names only
tail -n +2 src/data/periods.csv | cut -d',' -f1
```

**Sorting and analysis:**
```bash
# Sort by name
sort -t',' -k1 src/data/periods.csv

# Find unique continents
cut -d',' -f6 src/data/periods.csv | tail -n +2 | sort -u

# Count periods by type
cut -d',' -f8 src/data/periods.csv | tail -n +2 | sort | uniq -c
```

**For JSON operations** (if converting CSV to JSON):
```bash
# Use jq for JSON manipulation
cat periods.json | jq '.[] | select(.Continents | contains("Africa"))'
cat periods.json | jq 'length'  # Count items
cat periods.json | jq '.[0]'    # View first item
```

## CSV Schema Reference

Quick reference for column positions (1-indexed for cut/awk):
- Column 1: Name
- Column 2: Start
- Column 3: End
- Column 4: Description
- Column 5: Wikipedia
- Column 6: Continents
- Column 7: Regions
- Column 8: Type
