#!/usr/bin/env node

/**
 * CSV Link Validator
 *
 * Validates all Wikipedia links in CSV files to ensure they exist and are not broken.
 * Generates a validation report with any issues found.
 */

import { readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { WikipediaFetcher } from './wikipedia-fetcher.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Simple CSV parser (handles basic CSV format used in project)
 */
function parseCSV(csvContent) {
  const lines = csvContent.trim().split('\n');
  if (lines.length < 2) return [];

  const headers = lines[0].split(',');
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const values = line.split(',');
    const row = {};

    headers.forEach((header, index) => {
      row[header] = values[index]?.trim() || '';
    });

    rows.push(row);
  }

  return rows;
}

/**
 * Extract Wikipedia URLs from CSV rows
 */
function extractWikipediaUrls(rows, columnName = 'Wikipedia') {
  const urls = [];

  for (let i = 0; i < rows.length; i++) {
    const url = rows[i][columnName];
    if (url && url.includes('wikipedia.org')) {
      urls.push({
        url: url,
        rowIndex: i + 2, // +2 because: +1 for 0-index, +1 for header row
        rowData: rows[i]
      });
    }
  }

  return urls;
}

/**
 * Validate all links in a CSV file
 */
async function validateCSVFile(filePath, options = {}) {
  const { wikipediaColumn = 'Wikipedia', verbose = false } = options;

  console.log(`\nValidating: ${filePath}`);
  console.log('─'.repeat(60));

  // Read and parse CSV
  const csvContent = await readFile(filePath, 'utf-8');
  const rows = parseCSV(csvContent);

  console.log(`  Total rows: ${rows.length}`);

  // Extract Wikipedia URLs
  const urlEntries = extractWikipediaUrls(rows, wikipediaColumn);

  if (urlEntries.length === 0) {
    console.log(`  No Wikipedia URLs found in '${wikipediaColumn}' column\n`);
    return {
      file: filePath,
      totalRows: rows.length,
      urlsChecked: 0,
      valid: 0,
      invalid: 0,
      redirects: 0,
      issues: []
    };
  }

  console.log(`  Wikipedia URLs found: ${urlEntries.length}`);
  console.log('');

  // Validate URLs
  const fetcher = new WikipediaFetcher();
  const issues = [];
  let validCount = 0;
  let invalidCount = 0;
  let redirectCount = 0;

  for (let i = 0; i < urlEntries.length; i++) {
    const { url, rowIndex, rowData } = urlEntries[i];
    const result = await fetcher.validateUrl(url);

    const progress = `[${i + 1}/${urlEntries.length}]`;

    if (result.exists) {
      validCount++;
      if (result.redirect) {
        redirectCount++;
        if (verbose) {
          console.log(`${progress} ⚠️  Row ${rowIndex}: REDIRECT`);
          console.log(`      From: ${result.title}`);
          console.log(`      To: ${result.redirect}`);
        }
        issues.push({
          type: 'redirect',
          severity: 'warning',
          row: rowIndex,
          url: url,
          title: result.title,
          redirect: result.redirect,
          name: rowData.Name || rowData.name
        });
      } else {
        if (verbose) {
          console.log(`${progress} ✓ Row ${rowIndex}: ${result.title}`);
        }
      }
    } else {
      invalidCount++;
      console.log(`${progress} ✗ Row ${rowIndex}: INVALID - ${result.error}`);
      console.log(`      URL: ${url}`);
      issues.push({
        type: 'invalid',
        severity: 'error',
        row: rowIndex,
        url: url,
        error: result.error,
        name: rowData.Name || rowData.name
      });
    }
  }

  console.log('');
  console.log('Summary:');
  console.log(`  ✓ Valid: ${validCount}`);
  console.log(`  ✗ Invalid: ${invalidCount}`);
  console.log(`  ⚠️  Redirects: ${redirectCount}`);

  return {
    file: filePath,
    totalRows: rows.length,
    urlsChecked: urlEntries.length,
    valid: validCount,
    invalid: invalidCount,
    redirects: redirectCount,
    issues: issues
  };
}

/**
 * Generate a validation report
 */
function generateReport(results) {
  console.log('\n');
  console.log('═'.repeat(60));
  console.log('VALIDATION REPORT');
  console.log('═'.repeat(60));
  console.log('');

  // Overall summary
  const totalFiles = results.length;
  const totalUrls = results.reduce((sum, r) => sum + r.urlsChecked, 0);
  const totalValid = results.reduce((sum, r) => sum + r.valid, 0);
  const totalInvalid = results.reduce((sum, r) => sum + r.invalid, 0);
  const totalRedirects = results.reduce((sum, r) => sum + r.redirects, 0);

  console.log('Overall Summary:');
  console.log(`  Files checked: ${totalFiles}`);
  console.log(`  URLs checked: ${totalUrls}`);
  console.log(`  ✓ Valid: ${totalValid}`);
  console.log(`  ✗ Invalid: ${totalInvalid}`);
  console.log(`  ⚠️  Redirects: ${totalRedirects}`);
  console.log('');

  // List all issues
  const allIssues = results.flatMap(r => r.issues);

  if (allIssues.length === 0) {
    console.log('✓ No issues found! All Wikipedia links are valid.\n');
    return;
  }

  // Group issues by type
  const errors = allIssues.filter(i => i.type === 'invalid');
  const warnings = allIssues.filter(i => i.type === 'redirect');

  if (errors.length > 0) {
    console.log('ERRORS (Invalid/Broken Links):');
    console.log('─'.repeat(60));
    errors.forEach(issue => {
      console.log(`  ✗ ${issue.name || 'Unknown'} (Row ${issue.row})`);
      console.log(`    URL: ${issue.url}`);
      console.log(`    Error: ${issue.error}`);
      console.log('');
    });
  }

  if (warnings.length > 0) {
    console.log('WARNINGS (Redirects):');
    console.log('─'.repeat(60));
    console.log('These links work but redirect to different pages.');
    console.log('Consider updating to the canonical URL.\n');
    warnings.forEach(issue => {
      console.log(`  ⚠️  ${issue.name || 'Unknown'} (Row ${issue.row})`);
      console.log(`    From: ${issue.title}`);
      console.log(`    To: ${issue.redirect}`);
      console.log('');
    });
  }

  console.log('═'.repeat(60));
}

/**
 * Main CLI
 */
async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log(`
CSV Link Validator - Validate Wikipedia links in CSV files

Usage:
  node validate-csv-links.js <file.csv>                Validate a single CSV file
  node validate-csv-links.js <file1.csv> <file2.csv>   Validate multiple CSV files
  node validate-csv-links.js --all                     Validate all CSV files in src/data/
  node validate-csv-links.js --verbose <file.csv>      Show all results (including valid links)

Examples:
  node validate-csv-links.js src/data/events.csv
  node validate-csv-links.js src/data/events.csv src/data/people.csv
  node validate-csv-links.js --all
    `);
    process.exit(1);
  }

  let files = [];
  let verbose = false;

  if (args.includes('--verbose')) {
    verbose = true;
    args.splice(args.indexOf('--verbose'), 1);
  }

  if (args[0] === '--all') {
    // Find all CSV files in src/data/
    const dataDir = join(__dirname, '..', 'src', 'data');
    const { readdir } = await import('fs/promises');
    const entries = await readdir(dataDir);
    files = entries
      .filter(f => f.endsWith('.csv'))
      .map(f => join(dataDir, f));
  } else {
    files = args;
  }

  if (files.length === 0) {
    console.log('No CSV files found to validate.');
    process.exit(1);
  }

  const results = [];

  for (const file of files) {
    try {
      const result = await validateCSVFile(file, { verbose });
      results.push(result);
    } catch (error) {
      console.error(`\nError validating ${file}:`);
      console.error(error.message);
    }
  }

  generateReport(results);

  // Exit with error code if any invalid links found
  const hasErrors = results.some(r => r.invalid > 0);
  process.exit(hasErrors ? 1 : 0);
}

// Export for use as module
export { validateCSVFile, parseCSV, extractWikipediaUrls };

// Run CLI if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}
