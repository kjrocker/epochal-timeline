#!/usr/bin/env node

/**
 * Generate Periods CSV
 *
 * Converts curated period data from JSON to CSV format.
 * Validates required fields and ensures epochal-compatible date formats.
 */

import { readFile, writeFile } from 'fs/promises';
import { existsSync } from 'fs';

/**
 * CSV Schema for periods
 */
const REQUIRED_FIELDS = ['Name', 'Start', 'End', 'Description', 'Wikipedia'];
const OPTIONAL_FIELDS = ['Continents', 'Regions', 'Type'];
const ALL_FIELDS = [...REQUIRED_FIELDS, ...OPTIONAL_FIELDS];

/**
 * Validate a period object has all required fields
 */
function validatePeriod(period, index) {
  const errors = [];

  for (const field of REQUIRED_FIELDS) {
    if (!period[field] || period[field].trim() === '') {
      errors.push(`Missing required field '${field}'`);
    }
  }

  // Validate Wikipedia URL format
  if (period.Wikipedia && !period.Wikipedia.includes('wikipedia.org')) {
    errors.push('Wikipedia field must be a valid Wikipedia URL');
  }

  // Validate date formats (basic check)
  if (period.Start && !isValidDateFormat(period.Start)) {
    errors.push(`Start date '${period.Start}' may not be epochal-compatible`);
  }
  if (period.End && !isValidDateFormat(period.End)) {
    errors.push(`End date '${period.End}' may not be epochal-compatible`);
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors: errors,
      period: period,
      index: index
    };
  }

  return { valid: true };
}

/**
 * Check if date format is likely epochal-compatible
 * This is a heuristic check, not exhaustive
 */
function isValidDateFormat(dateStr) {
  if (!dateStr) return false;

  // Common epochal patterns:
  // - "1789"
  // - "1789 BCE"
  // - "14th century"
  // - "July 14, 1789"
  // - "3300 BCE"
  // - "early 3rd millennium BCE"

  const patterns = [
    /^\d{1,4}$/,                                    // "1789"
    /^\d{1,4}\s*(BCE|CE)$/,                        // "1789 BCE"
    /^\d{1,2}(?:st|nd|rd|th)\s+century(?:\s+BCE)?$/i, // "14th century BCE"
    /^(?:early|mid|late)\s+\d{1,2}(?:st|nd|rd|th)\s+century/i, // "early 3rd century"
    /^(?:early|mid|late)\s+\d{1,2}(?:st|nd|rd|th)\s+millennium/i, // "early 3rd millennium BCE"
    /^\w+\s+\d{1,2},?\s+\d{1,4}/,                  // "July 14, 1789"
    /^\d{1,4}\s+to\s+\d{1,4}/,                     // "206 BCE to 220 CE"
  ];

  return patterns.some(pattern => pattern.test(dateStr));
}

/**
 * Escape CSV field (wrap in quotes if contains comma or quote)
 */
function escapeCSVField(field) {
  if (!field) return '';

  const str = String(field);

  // If field contains comma, quote, or newline, wrap in quotes and escape quotes
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

/**
 * Convert period object to CSV row
 */
function periodToCSVRow(period) {
  return ALL_FIELDS.map(field => escapeCSVField(period[field] || '')).join(',');
}

/**
 * Convert array of periods to CSV string
 */
function periodsToCSV(periods) {
  const header = ALL_FIELDS.join(',');
  const rows = periods.map(periodToCSVRow);
  return [header, ...rows, ''].join('\n'); // Extra newline at end
}

/**
 * Load periods from JSON file
 */
async function loadPeriodsJSON(filePath) {
  if (!existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const content = await readFile(filePath, 'utf-8');
  const data = JSON.parse(content);

  // Handle both array and object with periods property
  if (Array.isArray(data)) {
    return data;
  } else if (data.periods && Array.isArray(data.periods)) {
    return data.periods;
  } else {
    throw new Error('JSON must be an array of periods or an object with a "periods" property');
  }
}

/**
 * Interactive prompt helper (basic implementation)
 */
async function prompt(question) {
  process.stdout.write(question + ' ');

  return new Promise((resolve) => {
    process.stdin.once('data', (data) => {
      resolve(data.toString().trim());
    });
  });
}

/**
 * Main CLI
 */
async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h') || args.length === 0) {
    console.log(`
Generate Periods CSV - Convert JSON period data to CSV format

Usage:
  node generate-periods-csv.js <input.json> [options]

Options:
  --output FILE      Output CSV file (default: src/data/periods.csv)
  --append           Append to existing CSV instead of overwriting
  --no-validate      Skip validation (not recommended)
  --template         Generate an empty template CSV file

Examples:
  node generate-periods-csv.js periods-candidates.json
  node generate-periods-csv.js my-periods.json --output custom-periods.csv
  node generate-periods-csv.js --template
    `);
    process.exit(args.length === 0 ? 1 : 0);
  }

  // Generate template mode
  if (args.includes('--template')) {
    const outputFile = args.includes('--output') ? args[args.indexOf('--output') + 1] : 'src/data/periods.csv';

    const template = ALL_FIELDS.join(',') + '\n';
    await writeFile(outputFile, template);

    console.log(`Template CSV created: ${outputFile}`);
    console.log('\nRequired columns:', REQUIRED_FIELDS.join(', '));
    console.log('Optional columns:', OPTIONAL_FIELDS.join(', '));
    process.exit(0);
  }

  const inputFile = args[0];
  const outputFile = args.includes('--output') ? args[args.indexOf('--output') + 1] : 'src/data/periods.csv';
  const appendMode = args.includes('--append');
  const skipValidation = args.includes('--no-validate');

  console.log('Configuration:');
  console.log(`  Input: ${inputFile}`);
  console.log(`  Output: ${outputFile}`);
  console.log(`  Mode: ${appendMode ? 'Append' : 'Overwrite'}`);
  console.log('');

  // Load periods
  console.log('Loading periods from JSON...');
  const periods = await loadPeriodsJSON(inputFile);
  console.log(`Loaded ${periods.length} periods`);

  // Validate unless skipped
  if (!skipValidation) {
    console.log('\nValidating periods...');
    const validationResults = periods.map((p, i) => validatePeriod(p, i));
    const errors = validationResults.filter(r => !r.valid);

    if (errors.length > 0) {
      console.log(`\n❌ Validation failed! Found ${errors.length} periods with errors:\n`);

      errors.forEach(({ period, index, errors }) => {
        console.log(`Period ${index + 1}: ${period.Name || '(unnamed)'}`);
        errors.forEach(err => console.log(`  - ${err}`));
        console.log('');
      });

      console.log('Fix these errors and try again, or use --no-validate to skip validation.');
      process.exit(1);
    }

    console.log('✓ All periods valid!');
  }

  // Check if output file exists
  if (existsSync(outputFile) && !appendMode) {
    console.log(`\n⚠️  Warning: ${outputFile} already exists and will be overwritten.`);

    // In interactive mode, ask for confirmation
    if (process.stdin.isTTY) {
      const answer = await prompt('Continue? (y/N):');
      if (answer.toLowerCase() !== 'y' && answer.toLowerCase() !== 'yes') {
        console.log('Cancelled.');
        process.exit(0);
      }
    }
  }

  // Generate CSV
  console.log('\nGenerating CSV...');
  const csvContent = periodsToCSV(periods);

  // Write to file
  if (appendMode && existsSync(outputFile)) {
    // Read existing CSV and append (skip header)
    const existing = await readFile(outputFile, 'utf-8');
    const rows = periodsToCSV(periods).split('\n').slice(1); // Skip header
    await writeFile(outputFile, existing.trimEnd() + '\n' + rows.join('\n'));
    console.log(`✓ Appended ${periods.length} periods to ${outputFile}`);
  } else {
    await writeFile(outputFile, csvContent);
    console.log(`✓ Wrote ${periods.length} periods to ${outputFile}`);
  }

  console.log('\nNext steps:');
  console.log('1. Review the CSV file for accuracy');
  console.log('2. Run: node validate-csv-links.js ' + outputFile);
  console.log('3. Integrate into your application');
}

// Export for use as module
export { validatePeriod, periodsToCSV, isValidDateFormat };

// Run CLI if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  // Enable stdin if in interactive mode
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(false);
  }

  main().catch(console.error);
}
