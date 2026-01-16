# Historical Periods Dataset - Implementation Plan

I'd like to replace the French Revolution dataset we're currently using with broader historical periods over a much longer timeline. To help with organic discovery, we need some scripts and small skills to help Claude generate accurate historical periods based on Wikipedia instead of LLM memory.

## ✅ Completed

- [x] Wikipedia fetcher script (`scripts/wikipedia-fetcher.js`)
  - Validates Wikipedia URLs exist and are not broken
  - Rate-limited API calls (1 request/second)
  - Caching to avoid redundant fetches
  - Handles redirects properly

- [x] CSV link validator (`scripts/validate-csv-links.js`)
  - Iterates through CSV files and checks all Wikipedia links
  - Rate-limited with wait times to reduce server load
  - Generates comprehensive validation reports
  - Identifies broken links and redirects

- [x] Wikipedia period miner (`scripts/mine-periods.js`)
  - Mines historical periods from Wikipedia timeline/list articles
  - Extracts period names, dates, and descriptions
  - Can enhance with individual article fetches
  - Outputs JSON for review before CSV conversion

- [x] CSV generator (`scripts/generate-periods-csv.js`)
  - Converts curated JSON period data to CSV format
  - Validates required fields and epochal date formats
  - Supports append mode for incremental additions
  - Template generation for new datasets

- [x] Claude research skill (`skills/wikipedia-research.md`)
  - Guidelines for researching periods using Wikipedia
  - Date formatting rules for epochal compatibility
  - Geographic tagging strategy
  - Quality checklist for period validation

- [x] Periods CSV template (`src/data/periods.csv`)
  - Schema: Name, Start, End, Description, Wikipedia, Continents, Regions, Type
  - 20 example periods spanning 5000 years
  - Global coverage across continents

## 🔄 Next Steps

### Phase 1: Data Expansion (Immediate)

- [ ] Run period miner on seed articles
  ```bash
  node scripts/mine-periods.js --enhance --limit 10 --verbose
  ```

- [ ] Review and curate mined periods
  - Manually review `periods-candidates.json`
  - Verify dates are epochal-compatible
  - Add missing geographic tags
  - Ensure descriptions are concise

- [ ] Generate expanded CSV
  ```bash
  node scripts/generate-periods-csv.js periods-candidates.json --append
  ```

- [ ] Validate all Wikipedia links
  ```bash
  node scripts/validate-csv-links.js src/data/periods.csv
  ```

### Phase 2: Code Integration

- [ ] Create Zod schema for periods (`src/data/periods.ts`)
  - Based on existing `events.ts` and `people.ts` patterns
  - Schema fields: name, start, end, description, wikipedia, continents, regions, type
  - Runtime validation of CSV data

- [ ] Implement period data loader
  - `loadPeriods()` function similar to `loadEvents()`
  - Parse CSV and convert dates using epochal
  - Export `Period` type and `Periods` type

- [ ] Update data aggregation (`src/data/index.ts`)
  - Rename `getData()` to `getFrenchRevolution()`
  - Create new `getGlobalData()` function for period data
  - Apply row-packing to periods if needed

- [ ] Hook up period data to UI
  - Pass period data from `getGlobalData()` to `timeline-content.tsx`
  - Render periods using existing bar/section rendering logic
  - Basic display only (visual enhancements deferred to later project)

### Phase 3: Data Quality & Expansion

**Note**: This phase will be tackled in small chunks over time.

- [ ] Fill geographic gaps
  - Ensure African periods are well-represented
  - Add more Asian periods (beyond China/Japan)
  - Include indigenous American periods
  - Cover Oceania civilizations

- [ ] Expand time coverage
  - Ancient periods (3000+ BCE)
  - Prehistoric periods (Neolithic, etc.)
  - Recent history (20th-21st century)

- [ ] Add specialized periods
  - Artistic movements (Impressionism, Art Deco, etc.)
  - Scientific revolutions
  - Economic periods (Great Depression, etc.)

- [ ] Validate and maintain data quality
  - Regular link validation runs
  - Update redirected URLs
  - Review for historical accuracy

### Phase 4: Enhanced Tooling

- [ ] Add search functionality to scripts
  - Search periods by name/date range/region
  - Filter mined candidates by criteria
  - Suggest related periods

- [ ] Create update workflow
  - Script to check for Wikipedia article changes
  - Detect new timeline articles
  - Automated refresh of period descriptions

- [ ] Documentation
  - Contributing guide for adding periods
  - Visualization configuration guide

## Deferred Features

The following visual enhancements will be pursued in a separate project:
- Filter by continent
- Filter by type (political, cultural, etc.)
- Toggle period visibility
- Search/highlight periods
- Color coding by type or continent
- Labels with responsive visibility
- Hover/click interactions for details

## 📊 Data Schema

### CSV Structure
```csv
Name,Start,End,Description,Wikipedia,Continents,Regions,Type
Bronze Age,3300 BCE,1200 BCE,Description...,https://...,Asia|Europe,Near East,archaeological
```

### Field Definitions
- **Name**: Period name (matches Wikipedia article title)
- **Start**: Start date (epochal format: "1789", "14th century", "3300 BCE")
- **End**: End date (epochal format)
- **Description**: 1-2 sentence summary from Wikipedia
- **Wikipedia**: Full Wikipedia URL
- **Continents**: Pipe-separated (Africa|Asia|Europe|Americas|Oceania|Global)
- **Regions**: Pipe-separated specific regions/countries
- **Type**: Pipe-separated (political|cultural|technological|economic|social|archaeological|religious)

## 🛠️ Script Usage

### Validate Wikipedia URL
```bash
node scripts/wikipedia-fetcher.js "https://en.wikipedia.org/wiki/Bronze_Age"
```

### Mine Periods
```bash
# Quick test (first 3 articles)
node scripts/mine-periods.js --limit 3 --verbose

# Full run with enhancement (slow, thorough)
node scripts/mine-periods.js --enhance

# Custom output file
node scripts/mine-periods.js --output my-periods.json
```

### Validate CSV Links
```bash
# Single file
node scripts/validate-csv-links.js src/data/periods.csv

# All CSV files
node scripts/validate-csv-links.js --all

# Verbose output
node scripts/validate-csv-links.js --verbose src/data/periods.csv
```

### Generate CSV
```bash
# From JSON
node scripts/generate-periods-csv.js periods-candidates.json

# Append to existing
node scripts/generate-periods-csv.js new-periods.json --append

# Custom output
node scripts/generate-periods-csv.js periods.json --output custom.csv

# Generate template
node scripts/generate-periods-csv.js --template
```

## 📚 Resources

- **Claude Skill**: See `skills/wikipedia-research.md` for research guidelines
- **Scripts**: See `scripts/README.md` for detailed documentation
- **Example Data**: See `src/data/periods.csv` for 20 starter periods

## 🎯 Success Criteria (Phase 1-2)

- [ ] Dataset covers 5000+ years of history
- [ ] All major continents represented proportionally
- [ ] At least 100 high-quality, validated periods
- [ ] All Wikipedia links validated and working
- [ ] Dates are epochal-compatible and render correctly
- [ ] Period data accessible via `getGlobalData()` function
- [ ] Periods display in timeline using existing rendering logic
- [ ] Performance remains good with expanded dataset

## 🎯 Long-term Goals (Phase 3-4)

- Geographic representation: Ensure diverse global coverage
- Data quality: Regular validation and maintenance workflows
- Enhanced tooling: Search, filtering, and automated updates
- Visual enhancements: Deferred to separate project
