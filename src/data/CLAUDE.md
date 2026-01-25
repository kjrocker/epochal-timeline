# Data Layer

This directory acts as the "data-layer" or "backend" for the application. It handles loading static data from CSV files, validating it, and performing non-visualization-related data transformations.

> **Working with CSV files?** See [CSV_GUIDE.md](./CSV_GUIDE.md) for detailed command-line tools and techniques.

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
