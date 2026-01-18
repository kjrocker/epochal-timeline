# Data Layer

This directory acts as the "data-layer" or "backend" for the application. It handles loading static data from CSV files, validating it, and performing non-visualization-related data transformations.

## Working with CSV Files

**IMPORTANT**: Do not load entire CSV files into context. Use command-line tools to inspect and manipulate CSV data efficiently.

### Recommended Tools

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

### CSV Schema Reference

Quick reference for column positions (1-indexed for cut/awk):
- Column 1: Name
- Column 2: Start
- Column 3: End
- Column 4: Description
- Column 5: Wikipedia
- Column 6: Continents
- Column 7: Regions
- Column 8: Type

## Data Loading Pipeline

The data layer loads CSV files at build time and transforms them into typed, validated data structures:

1. **CSV Import** - CSV files are imported as raw strings using Vite's `?raw` import suffix
2. **Parsing** - Basic CSV parsing using string splitting (assumes no commas within fields)
3. **Date Conversion** - Date strings are converted to exact date ranges using `epochize()` from the `epochal` library
   - Example: `"1789"` → `[Date(1789-01-01), Date(1789-12-31)]`
   - Example: `"July 14, 1789"` → `[Date(1789-07-14), Date(1789-07-14)]`
4. **Schema Validation** - Data is validated at runtime using Zod schemas
5. **Type Inference** - TypeScript types are automatically inferred from Zod schemas using `z.infer<>`

## Files

### `people.ts`
Loads and validates people data with born/died dates.

**Schema:**
- `name` - Person's full name
- `born` - Birth date string (parsed by epochal)
- `died` - Death date string (parsed by epochal)
- `description` - Brief description
- `wikipedia` - Wikipedia URL
- `isRevolution` - Boolean flag
- `start` - Computed start Date (from born)
- `end` - Computed end Date (from died)

Exports: `loadPeople()`, `loadPeopleSafe()`, `Person` type, `People` type

### `events.ts`
Loads and validates event data.

**Schema:**
- `name` - Event name
- `date` - Date string (parsed by epochal)
- `description` - Brief description
- `wikipedia` - Wikipedia URL
- `isRevolution` - Boolean flag
- `start` - Computed start Date (from date)
- `end` - Computed end Date (from date)

Exports: `loadEvents()`, `loadEventsSafe()`, `Event` type, `Events` type

### `index.ts`
Main data aggregation module. Exports functions that combine and transform the raw data for consumption by the UI layer.

**Key exports:**
- `getData()` - Returns the full dataset with events split into points/bars and people in rows
  - Calls `filterShortEvents()` to separate short events (points) from long events (bars)
  - Calls `createRows()` to pack items into non-overlapping rows
  - Returns `{ min, max, points, events, people }`
- `getPeople()` - Returns just people data with row packing
- `getEvents()` - Returns just events data with row packing

**Helper functions:**
- `getMinDate()` - Finds earliest start date in a dataset
- `getMaxDate()` - Finds latest end date in a dataset

## Data Transformations

The data layer is responsible for these non-visualization transformations:

1. **Date Range Conversion** - Converting human-readable date strings into precise start/end Date objects
2. **Event Filtering** - Separating "short" events (shown as points) from "long" events (shown as bars) using `filterShortEvents()`
3. **Row Packing** - Organizing overlapping time ranges into non-overlapping rows using `createRows()` from `src/lib/`
4. **Min/Max Calculation** - Computing the overall time bounds of the dataset

## Type Safety

All data structures are validated at runtime using Zod schemas. The schemas serve two purposes:

1. **Runtime validation** - Ensures CSV data matches expected format
2. **Type generation** - TypeScript types are inferred from schemas, guaranteeing type/schema consistency

Example:
```typescript
const PersonSchema = z.object({ name: z.string(), ... });
export type Person = z.infer<typeof PersonSchema>;
```

This means types automatically stay in sync with validation rules.
