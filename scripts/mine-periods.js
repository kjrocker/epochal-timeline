#!/usr/bin/env node

/**
 * Wikipedia Period Miner
 *
 * Mines historical periods from Wikipedia timeline and list articles.
 * Extracts period names, dates, descriptions, and geographic information.
 * Outputs candidate periods for human review before adding to CSV.
 */

import { readFile, writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import { WikipediaFetcher } from './wikipedia-fetcher.js';

/**
 * Seed Wikipedia articles for mining historical periods
 */
const SEED_ARTICLES = [
  'List_of_time_periods',
  'Periodization',
  'Timeline_of_ancient_history',
  'Timeline_of_the_Middle_Ages',
  'Timeline_of_the_early_modern_period',
  'Timeline_of_modern_history',
  'List_of_archaeological_periods',
  'Timeline_of_Chinese_history',
  'Timeline_of_African_history',
  'Timeline_of_Indian_history',
  'Timeline_of_Japanese_history',
  'Timeline_of_Islamic_history',
  'Timeline_of_European_history',
  'Timeline_of_ancient_Greece',
  'Timeline_of_ancient_Rome',
  'Timeline_of_ancient_Mesopotamia',
  'Timeline_of_the_indigenous_peoples_of_the_Americas'
];

/**
 * Fetch Wikipedia page content using the API
 */
async function fetchPageContent(fetcher, title) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    titles: title,
    prop: 'revisions',
    rvprop: 'content',
    rvslots: 'main',
    redirects: 1
  });

  const url = `https://en.wikipedia.org/w/api.php?${params}`;

  // Check cache first
  const cached = await fetcher.cache.get(url);
  if (cached) {
    return cached;
  }

  // Rate limit
  await fetcher.rateLimiter.wait();

  const response = await fetch(url, {
    headers: {
      'User-Agent': fetcher.config.userAgent
    }
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const data = await response.json();

  // Cache the response
  await fetcher.cache.set(url, data);

  return data;
}

/**
 * Extract wiki markup content from API response
 */
function extractWikiContent(apiResponse) {
  const pages = apiResponse.query?.pages;
  if (!pages) return null;

  const page = Object.values(pages)[0];
  if (page.missing) return null;

  const content = page.revisions?.[0]?.slots?.main?.['*'];
  return content || null;
}

/**
 * Simple pattern matching for period extraction
 * This is a basic implementation - for production use, consider wtf_wikipedia library
 */
function extractPeriodsFromWikiMarkup(wikitext, sourceTitle) {
  const periods = [];

  // Pattern 1: Wiki links with dates in proximity
  // Example: [[Bronze Age]] (c. 3300–1200 BCE)
  const linkWithDatePattern = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]\s*(?:\([^\)]*)?(\d{1,4}(?:\s*(?:BCE|CE|BC|AD))?\s*[-–—]\s*\d{1,4}(?:\s*(?:BCE|CE|BC|AD))?)/gi;

  let match;
  while ((match = linkWithDatePattern.exec(wikitext)) !== null) {
    periods.push({
      name: match[1].trim(),
      dateRange: match[2].trim(),
      source: sourceTitle,
      confidence: 'medium'
    });
  }

  // Pattern 2: Headings that look like periods
  // Example: === Bronze Age ===
  const headingPattern = /^===?\s*([^=]+?)\s*===?$/gm;

  while ((match = headingPattern.exec(wikitext)) !== null) {
    const heading = match[1].trim();

    // Check if heading contains date-like patterns
    if (/\d{1,4}/.test(heading) || /century|age|period|era|dynasty|empire/i.test(heading)) {
      periods.push({
        name: heading,
        dateRange: null,
        source: sourceTitle,
        confidence: 'low',
        type: 'heading'
      });
    }
  }

  // Pattern 3: List items with dates
  // Example: * [[Han Dynasty]] (206 BCE – 220 CE)
  const listItemPattern = /^\*+\s*(?:\[\[)?([^|\]]+)(?:\|[^\]]+)?\]?\]?\s*(?:\([^\)]*)?(\d{1,4}(?:\s*(?:BCE|CE|BC|AD))?\s*[-–—]\s*\d{1,4}(?:\s*(?:BCE|CE|BC|AD))?)/gm;

  while ((match = listItemPattern.exec(wikitext)) !== null) {
    periods.push({
      name: match[1].trim(),
      dateRange: match[2].trim(),
      source: sourceTitle,
      confidence: 'high',
      type: 'list'
    });
  }

  return periods;
}

/**
 * Enhance period data by fetching individual Wikipedia pages
 */
async function enhancePeriod(fetcher, period) {
  try {
    // Convert name to Wikipedia title format
    const title = period.name.replace(/ /g, '_');

    const result = await fetcher.validateUrl(`https://en.wikipedia.org/wiki/${title}`);

    if (!result.exists) {
      return {
        ...period,
        valid: false,
        wikipedia: null
      };
    }

    // Fetch full page content for more details
    const pageData = await fetchPageContent(fetcher, result.title);
    const wikitext = extractWikiContent(pageData);

    // Try to extract infobox dates (very basic pattern)
    let infoboxDates = null;
    if (wikitext) {
      const infoboxMatch = wikitext.match(/\{\{Infobox[^}]*?established\s*=\s*([^|\n}]+)/i);
      if (infoboxMatch) {
        infoboxDates = infoboxMatch[1].trim();
      }
    }

    return {
      ...period,
      valid: true,
      wikipedia: result.canonicalUrl,
      description: result.extract,
      infoboxDates: infoboxDates,
      title: result.title
    };
  } catch (error) {
    return {
      ...period,
      valid: false,
      error: error.message
    };
  }
}

/**
 * Normalize date formats to epochal-compatible format
 * This is a best-effort conversion - manual review recommended
 */
function normalizeDateForEpochal(dateStr) {
  if (!dateStr) return null;

  // Already in good format
  if (/^\d{1,4}\s*(BCE|CE|BC|AD)$/.test(dateStr)) {
    return dateStr.replace('BC', 'BCE').replace('AD', 'CE');
  }

  // Extract year and era
  const match = dateStr.match(/(\d{1,4})\s*(BCE|CE|BC|AD)?/);
  if (match) {
    const year = match[1];
    const era = match[2] ? match[2].replace('BC', 'BCE').replace('AD', 'CE') : 'CE';
    return `${year} ${era}`;
  }

  return dateStr; // Return as-is for manual review
}

/**
 * Mine periods from seed articles
 */
async function minePeriods(sourceArticles = SEED_ARTICLES, options = {}) {
  const { limit = null, verbose = false } = options;

  const fetcher = new WikipediaFetcher();
  const allPeriods = [];

  console.log('Mining historical periods from Wikipedia...\n');

  const articlesToProcess = limit ? sourceArticles.slice(0, limit) : sourceArticles;

  for (let i = 0; i < articlesToProcess.length; i++) {
    const article = articlesToProcess[i];
    const progress = `[${i + 1}/${articlesToProcess.length}]`;

    console.log(`${progress} Fetching: ${article}`);

    try {
      const pageData = await fetchPageContent(fetcher, article);
      const wikitext = extractWikiContent(pageData);

      if (!wikitext) {
        console.log(`  ⚠️  Could not extract content`);
        continue;
      }

      const periods = extractPeriodsFromWikiMarkup(wikitext, article);
      console.log(`  Found ${periods.length} candidate periods`);

      if (verbose && periods.length > 0) {
        periods.slice(0, 5).forEach(p => {
          console.log(`    - ${p.name} ${p.dateRange || ''}`);
        });
        if (periods.length > 5) {
          console.log(`    ... and ${periods.length - 5} more`);
        }
      }

      allPeriods.push(...periods);

    } catch (error) {
      console.log(`  ✗ Error: ${error.message}`);
    }
  }

  console.log(`\nTotal candidate periods found: ${allPeriods.length}`);

  // Deduplicate by name
  const uniquePeriods = [];
  const seen = new Set();

  for (const period of allPeriods) {
    if (!seen.has(period.name)) {
      seen.add(period.name);
      uniquePeriods.push(period);
    }
  }

  console.log(`Unique periods: ${uniquePeriods.length}`);

  return uniquePeriods;
}

/**
 * Main CLI
 */
async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Wikipedia Period Miner - Extract historical periods from Wikipedia

Usage:
  node mine-periods.js [options]

Options:
  --limit N          Process only first N seed articles
  --verbose          Show detailed output
  --enhance          Fetch individual Wikipedia pages for each period (slow!)
  --output FILE      Save results to JSON file (default: periods-candidates.json)

Examples:
  node mine-periods.js
  node mine-periods.js --limit 3 --verbose
  node mine-periods.js --enhance --output my-periods.json
    `);
    process.exit(0);
  }

  const limit = args.includes('--limit') ? parseInt(args[args.indexOf('--limit') + 1]) : null;
  const verbose = args.includes('--verbose');
  const enhance = args.includes('--enhance');
  const outputFile = args.includes('--output') ? args[args.indexOf('--output') + 1] : 'periods-candidates.json';

  console.log('Configuration:');
  console.log(`  Seed articles: ${limit || SEED_ARTICLES.length}`);
  console.log(`  Enhance with individual pages: ${enhance ? 'Yes' : 'No'}`);
  console.log(`  Output file: ${outputFile}`);
  console.log('');

  const periods = await minePeriods(SEED_ARTICLES, { limit, verbose });

  // Enhance periods if requested
  if (enhance && periods.length > 0) {
    console.log(`\nEnhancing periods with individual Wikipedia pages...`);
    console.log('This may take several minutes due to rate limiting.\n');

    const fetcher = new WikipediaFetcher();
    const enhanced = [];

    for (let i = 0; i < periods.length; i++) {
      const period = periods[i];
      console.log(`[${i + 1}/${periods.length}] ${period.name}`);

      const enhancedPeriod = await enhancePeriod(fetcher, period);
      if (enhancedPeriod.valid) {
        enhanced.push(enhancedPeriod);
      }
    }

    console.log(`\nValid periods with Wikipedia articles: ${enhanced.length}`);

    // Save to file
    await writeFile(outputFile, JSON.stringify(enhanced, null, 2));
    console.log(`\nResults saved to: ${outputFile}`);
  } else {
    // Save unenhanced results
    await writeFile(outputFile, JSON.stringify(periods, null, 2));
    console.log(`\nResults saved to: ${outputFile}`);
    console.log('\nNote: Run with --enhance to validate and enrich these periods with Wikipedia data.');
  }

  console.log('\nNext steps:');
  console.log('1. Review the JSON file and curate the periods');
  console.log('2. Use generate-periods-csv.js to convert to CSV format');
}

// Export for use as module
export { minePeriods, extractPeriodsFromWikiMarkup, normalizeDateForEpochal };

// Run CLI if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}
