# Wikipedia Historical Period Research Skill

This skill guides Claude in researching and validating historical periods using Wikipedia as the authoritative source.

## Core Principles

1. **Always verify with Wikipedia** - Never rely on LLM training data for dates, names, or historical details
2. **Use Wikipedia's exact date formats** - The epochal library handles all Wikipedia date formats; if it fails, that's an epochal bug
3. **Accept overlaps** - Historical periods naturally overlap (e.g., Late Bronze Age overlaps Early Iron Age)
4. **Create regional entries when dates differ significantly** - Same period name may have different dates in different regions

## Date Formatting

**Use Wikipedia's date formats directly** - The epochal library handles all standard Wikipedia date formats:
- Years: `1789`, `1789 BCE`, `206 BCE`
- Centuries: `14th century`, `14th century BCE`, `early 14th century`
- Millennia: `3rd millennium BCE`, `early 3rd millennium BCE`
- Full dates: `July 14, 1789`, `July 1789`
- Ranges: `206 BCE to 220 CE`
- Approximate: `ca. 3300 BCE` or use century/millennium precision

## Geographic Tagging

**Continents** (pipe-separated): `Africa`, `Asia`, `Europe`, `North America`, `South America`, `Oceania`, `Americas`, `Global`

**Regions** (pipe-separated, use modern names): `China`, `India`, `Egypt`, `Mediterranean`, `East Asia`, `Western Europe`, `Middle East`, `North Africa`, `Scandinavia`, `Britain`, `Japan`, `Southeast Asia`, `Central America`, `South Asia`, etc.

Examples: `Africa|Asia|Europe`, `China`, `Italy|Western Europe`

## Type Classification

**Types** (pipe-separated): `political`, `cultural`, `technological`, `economic`, `social`, `archaeological`, `religious`

Can combine: `political|cultural`, `archaeological|technological`

## Research Workflow

1. **Find period on Wikipedia** - Verify article exists, note canonical title
2. **Extract from Wikipedia article**:
   - Name (article title)
   - Start/End dates (from infobox or lead, use Wikipedia's exact format)
   - Description (1-2 sentences from lead paragraph)
   - Geographic scope (for tagging)
   - Wikipedia URL (canonical)
3. **Tag geography** - Assign continents and regions
4. **Classify type** - Assign one or more types
5. **Format as CSV row**:
   ```csv
   Name,Start,End,Description,Wikipedia,Continents,Regions,Type
   Bronze Age,3300 BCE,1200 BCE,Period characterized by the use of bronze for tools and weapons,https://en.wikipedia.org/wiki/Bronze_Age,Africa|Asia|Europe,Mediterranean|Near East,archaeological|technological
   ```

## Common Pitfalls

❌ Don't:
- Use dates from memory instead of Wikipedia
- Omit required fields (Name, Start, End, Description, Wikipedia)
- Use partial Wikipedia URLs

✓ Do:
- Always fetch Wikipedia article to verify
- Use Wikipedia's exact date formats
- Fill all required fields
- Use full URLs: `https://en.wikipedia.org/wiki/Article_Name`

## Scripts

- `scripts/wikipedia-fetcher.js` - Validate Wikipedia URLs
- `scripts/validate-csv-links.js` - Validate all links in CSV files
- `scripts/mine-periods.js` - Mine periods from timeline articles
- `scripts/generate-periods-csv.js` - Convert JSON to CSV

See `scripts/README.md` for usage details.

## Quality Checklist

- [ ] Wikipedia article exists (not disambiguation page)
- [ ] Name matches canonical Wikipedia title
- [ ] Dates from Wikipedia (exact format)
- [ ] Description from Wikipedia (1-2 sentences)
- [ ] Full Wikipedia URL
- [ ] Geographic tags assigned
- [ ] Type(s) assigned
