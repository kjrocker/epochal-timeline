# Historical Periods Dataset Scripts

This directory contains Node.js scripts for building and maintaining a Wikipedia-validated dataset of historical periods. All scripts use ES modules and the Wikipedia API to ensure data accuracy.

## Prerequisites

- Node.js 18+ (for native `fetch` support)
- No additional dependencies required (uses only Node.js built-ins)

## Scripts Overview

| Script | Purpose | Speed |
|--------|---------|-------|
| `wikipedia-fetcher.js` | Validate Wikipedia URLs | Fast |
| `validate-csv-links.js` | Check all CSV links | Medium |
| `mine-periods.js` | Extract periods from Wikipedia | Slow |
| `generate-periods-csv.js` | Convert JSON to CSV | Fast |

## Quick Start

### 1. Test the Wikipedia Fetcher

```bash
# Validate a single URL
node scripts/wikipedia-fetcher.js "https://en.wikipedia.org/wiki/Bronze_Age"

# Validate multiple URLs
node scripts/wikipedia-fetcher.js --batch \
  "https://en.wikipedia.org/wiki/Renaissance" \
  "https://en.wikipedia.org/wiki/Han_dynasty"
```

### 2. Validate Existing CSV Files

```bash
# Check all Wikipedia links in periods.csv
node scripts/validate-csv-links.js src/data/periods.csv

# Check all CSV files in src/data/
node scripts/validate-csv-links.js --all

# Show verbose output (including valid links)
node scripts/validate-csv-links.js --verbose src/data/periods.csv
```

### 3. Mine New Periods from Wikipedia

```bash
# Quick test: first 3 seed articles
node scripts/mine-periods.js --limit 3 --verbose

# Full run: all seed articles (faster, less detailed)
node scripts/mine-periods.js

# Enhanced run: validate each period individually (slow but thorough)
node scripts/mine-periods.js --enhance
```

### 4. Generate CSV from Curated Data

```bash
# Convert JSON to CSV
node scripts/generate-periods-csv.js periods-candidates.json

# Append to existing periods.csv
node scripts/generate-periods-csv.js new-periods.json --append

# Generate empty template
node scripts/generate-periods-csv.js --template
```

## Complete Workflow

### Adding New Periods to the Dataset

**Step 1: Mine candidate periods**
```bash
node scripts/mine-periods.js --limit 5 --verbose
```
This creates `periods-candidates.json` with extracted periods.

**Step 2: Review and curate**
Edit `periods-candidates.json`:
- Remove duplicates
- Fix date formats (ensure epochal compatibility)
- Add missing fields (Continents, Regions, Type)
- Verify descriptions are concise

**Step 3: Convert to CSV**
```bash
node scripts/generate-periods-csv.js periods-candidates.json --append
```

**Step 4: Validate all links**
```bash
node scripts/validate-csv-links.js src/data/periods.csv
```

**Step 5: Fix any issues**
If validation finds broken links or redirects, update the CSV and revalidate.

## Script Details

### wikipedia-fetcher.js

**Purpose**: Validate Wikipedia URLs and extract article metadata.

**Features**:
- Uses Wikipedia API (not screen scraping)
- Rate-limited (1 request/second)
- Caches responses in `.cache/` directory
- Handles redirects
- Detects missing/invalid articles

**Usage**:
```bash
# Single URL
node scripts/wikipedia-fetcher.js "URL"

# Multiple URLs
node scripts/wikipedia-fetcher.js --batch "URL1" "URL2" "URL3"

# Clear cache
node scripts/wikipedia-fetcher.js --clear-cache
```

**Output Example**:
```
✓ Valid Wikipedia article
  Title: Bronze Age
  URL: https://en.wikipedia.org/wiki/Bronze_Age
  Summary: The Bronze Age is a prehistoric period...
```

**Use as Module**:
```javascript
import { WikipediaFetcher } from './wikipedia-fetcher.js';

const fetcher = new WikipediaFetcher();
const result = await fetcher.validateUrl('https://en.wikipedia.org/wiki/Bronze_Age');

if (result.exists) {
  console.log(`Valid: ${result.title}`);
}
```

---

### validate-csv-links.js

**Purpose**: Validate all Wikipedia URLs in CSV files.

**Features**:
- Parses CSV files (basic format)
- Validates each Wikipedia URL
- Rate-limited to avoid overloading Wikipedia
- Generates comprehensive reports
- Identifies broken links and redirects
- Exit code 1 if errors found (useful for CI)

**Usage**:
```bash
# Single file
node scripts/validate-csv-links.js <file.csv>

# Multiple files
node scripts/validate-csv-links.js <file1.csv> <file2.csv>

# All CSV files in src/data/
node scripts/validate-csv-links.js --all

# Verbose (show valid links too)
node scripts/validate-csv-links.js --verbose <file.csv>
```

**Output Example**:
```
Validating: src/data/periods.csv
────────────────────────────────────────────────────────
  Total rows: 20
  Wikipedia URLs found: 20

[1/20] ✓ Bronze Age
[2/20] ⚠️  Row 5: REDIRECT
      From: Han dynasty
      To: Han Dynasty
[3/20] ✗ Row 10: INVALID - Page does not exist

Summary:
  ✓ Valid: 18
  ✗ Invalid: 1
  ⚠️  Redirects: 1
```

**Use as Module**:
```javascript
import { validateCSVFile } from './validate-csv-links.js';

const result = await validateCSVFile('src/data/periods.csv');
console.log(`Valid: ${result.valid}, Invalid: ${result.invalid}`);
```

---

### mine-periods.js

**Purpose**: Extract historical periods from Wikipedia timeline/list articles.

**Features**:
- Processes 17 seed Wikipedia articles
- Uses pattern matching to extract periods
- Can enhance with individual article fetches
- Outputs JSON for manual review
- Deduplicates by period name

**Seed Articles**:
- List of time periods
- Timeline of ancient history
- Timeline of the Middle Ages
- Timeline of modern history
- Regional timelines (Chinese, African, Islamic, etc.)

**Usage**:
```bash
# Basic run (fast)
node scripts/mine-periods.js

# Limit to first N articles
node scripts/mine-periods.js --limit 5

# Show verbose output
node scripts/mine-periods.js --verbose

# Enhance with individual page fetches (slow!)
node scripts/mine-periods.js --enhance

# Custom output file
node scripts/mine-periods.js --output my-periods.json

# Combined
node scripts/mine-periods.js --limit 3 --enhance --verbose
```

**Output**:
Creates a JSON file with candidate periods:
```json
[
  {
    "name": "Bronze Age",
    "dateRange": "3300–1200 BCE",
    "source": "Timeline_of_ancient_history",
    "confidence": "high",
    "valid": true,
    "wikipedia": "https://en.wikipedia.org/wiki/Bronze_Age",
    "description": "Period characterized by use of bronze..."
  }
]
```

**Performance**:
- Basic run: ~30 seconds (17 articles)
- Enhanced run: ~5-10 minutes (fetches each period individually)

**Note**: Results need manual curation before CSV conversion!

---

### generate-periods-csv.js

**Purpose**: Convert curated JSON period data to CSV format.

**Features**:
- Validates required fields
- Checks date format compatibility with epochal
- Escapes CSV special characters
- Supports append mode
- Interactive confirmation for overwrites
- Template generation

**CSV Schema**:
```csv
Name,Start,End,Description,Wikipedia,Continents,Regions,Type
```

**Required Fields**:
- Name, Start, End, Description, Wikipedia

**Optional Fields**:
- Continents, Regions, Type

**Usage**:
```bash
# Convert JSON to CSV (overwrites)
node scripts/generate-periods-csv.js <input.json>

# Append to existing CSV
node scripts/generate-periods-csv.js <input.json> --append

# Custom output location
node scripts/generate-periods-csv.js <input.json> --output custom.csv

# Skip validation (not recommended)
node scripts/generate-periods-csv.js <input.json> --no-validate

# Generate empty template
node scripts/generate-periods-csv.js --template
```

**JSON Format**:
```json
[
  {
    "Name": "Bronze Age",
    "Start": "3300 BCE",
    "End": "1200 BCE",
    "Description": "Period characterized by...",
    "Wikipedia": "https://en.wikipedia.org/wiki/Bronze_Age",
    "Continents": "Africa|Asia|Europe",
    "Regions": "Near East|Mediterranean",
    "Type": "archaeological|technological"
  }
]
```

**Validation Checks**:
- All required fields present
- Wikipedia URL is valid format
- Start/End dates are epochal-compatible
- No empty required fields

---

## Caching

All scripts use a shared cache directory: `scripts/.cache/`

**Benefits**:
- Faster repeated runs
- Reduces load on Wikipedia servers
- Persists between script runs

**Managing Cache**:
```bash
# Clear all cached data
node scripts/wikipedia-fetcher.js --clear-cache

# Or manually delete
rm -rf scripts/.cache
```

**Cache Format**:
- Files are named by base64-encoded URL
- Contains raw Wikipedia API JSON responses
- Self-cleaning after 15 minutes (built into WikipediaFetcher)

## Rate Limiting

All scripts respect Wikipedia's servers with rate limiting:

- **Default**: 1000ms (1 second) between requests
- **Configurable**: Edit `CONFIG.rateLimit` in each script
- **User-Agent**: Identifies as "HistoricalPeriodsDataset/1.0"

**Best Practices**:
- Don't reduce rate limit below 500ms
- Run large mining operations during off-peak hours
- Use cache to avoid redundant requests
- Be patient with `--enhance` mode (it's slow by design)

## Troubleshooting

### "Module not found" errors

**Problem**: Scripts use ES modules (`import`/`export`)

**Solution**: Ensure package.json has `"type": "module"`

### "fetch is not defined"

**Problem**: Using Node.js < 18

**Solution**: Upgrade to Node.js 18 or later

### Rate limit errors from Wikipedia

**Problem**: Making too many requests too quickly

**Solution**:
- Increase rate limit in script CONFIG
- Clear cache and retry
- Wait a few minutes before retrying

### CSV parsing errors

**Problem**: CSV contains commas in fields without proper escaping

**Solution**:
- Use `generate-periods-csv.js` to create CSVs (auto-escapes)
- Manually wrap fields with commas in double quotes

### Date format validation warnings

**Problem**: Date doesn't match epochal patterns

**Solution**: See `skills/wikipedia-research.md` for valid formats:
- `1789` ✓
- `1789 BCE` ✓
- `14th century` ✓
- `14th-17th century` ✗ (use separate Start/End)

## Advanced Usage

### Using Scripts as Modules

All scripts export their main functions:

```javascript
// Fetch and validate Wikipedia URLs
import { WikipediaFetcher } from './scripts/wikipedia-fetcher.js';

const fetcher = new WikipediaFetcher();
const results = await fetcher.validateUrls([...urls]);
```

```javascript
// Validate CSV files programmatically
import { validateCSVFile } from './scripts/validate-csv-links.js';

const result = await validateCSVFile('data.csv', { verbose: true });
```

```javascript
// Mine periods programmatically
import { minePeriods } from './scripts/mine-periods.js';

const periods = await minePeriods(customArticleList, { limit: 10 });
```

### Custom Seed Articles

Edit `SEED_ARTICLES` array in `mine-periods.js`:

```javascript
const SEED_ARTICLES = [
  'List_of_time_periods',
  'Timeline_of_ancient_history',
  // Add your custom articles here
  'Timeline_of_my_custom_topic'
];
```

### Custom Validation Rules

Edit `validatePeriod()` in `generate-periods-csv.js` to add custom checks.

## Integration with Claude

The `skills/wikipedia-research.md` file provides guidelines for Claude to:
- Research periods using these scripts
- Format dates correctly for epochal
- Apply geographic tagging consistently
- Validate data quality

**Workflow with Claude**:
1. Ask Claude to research specific periods
2. Claude uses skills/wikipedia-research.md guidelines
3. Claude validates with scripts before adding to CSV
4. Manual review of additions

## Performance Tips

**Fast Validation** (~30 seconds):
```bash
node scripts/validate-csv-links.js src/data/periods.csv
```

**Fast Mining** (~30 seconds):
```bash
node scripts/mine-periods.js --limit 5
```

**Thorough Mining** (~10 minutes):
```bash
node scripts/mine-periods.js --enhance
```

**Batch Processing**:
Process in chunks and combine:
```bash
node scripts/mine-periods.js --limit 5 --output batch1.json
node scripts/mine-periods.js --limit 5 --output batch2.json
# Manually combine JSON files, then:
node scripts/generate-periods-csv.js combined.json
```

## Contributing

When adding new periods:

1. ✅ Use scripts to validate Wikipedia URLs
2. ✅ Follow epochal date format guidelines
3. ✅ Add geographic tags (Continents, Regions)
4. ✅ Classify by type (political, cultural, etc.)
5. ✅ Run validation before committing
6. ✅ Review TODO.md for data quality goals

## Resources

- **Wikipedia API**: https://www.mediawiki.org/wiki/API:Main_page
- **Epochal Library**: https://github.com/gorhill/epochal
- **Claude Skill**: `skills/wikipedia-research.md`
- **TODO**: `TODO.md` for implementation roadmap

## License

Scripts are part of the Historical Periods Timeline project.
