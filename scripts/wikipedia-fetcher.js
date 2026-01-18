#!/usr/bin/env node

/**
 * Wikipedia Fetcher
 *
 * Fetches and validates Wikipedia articles with rate limiting and caching.
 * Uses Wikipedia API to check article existence and extract metadata.
 */

import { readFile, writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Configuration
const CONFIG = {
  // User-Agent following Wikipedia's policy: https://meta.wikimedia.org/wiki/User-Agent_policy
  // Format: clientname/version (contact) framework/version
  userAgent: 'HistoricalPeriodsDataset/1.0 (Educational research project; contact via GitHub) kjrocker/epochal',
  rateLimit: 1000, // milliseconds between requests (1 req/sec, respects Wikipedia etiquette)
  cacheDir: join(__dirname, '.cache'),
  // Use REST API as primary (better structured data)
  restApiEndpoint: 'https://en.wikipedia.org/api/rest_v1/page/summary',
  // Action API as fallback
  actionApiEndpoint: 'https://en.wikipedia.org/w/api.php'
};

// Simple cache manager
class Cache {
  constructor(cacheDir) {
    this.cacheDir = cacheDir;
  }

  async init() {
    if (!existsSync(this.cacheDir)) {
      await mkdir(this.cacheDir, { recursive: true });
    }
  }

  getCachePath(url) {
    const hash = Buffer.from(url).toString('base64').replace(/[/+=]/g, '_');
    return join(this.cacheDir, `${hash}.json`);
  }

  async get(url) {
    const cachePath = this.getCachePath(url);
    if (existsSync(cachePath)) {
      const data = await readFile(cachePath, 'utf-8');
      return JSON.parse(data);
    }
    return null;
  }

  async set(url, data) {
    await this.init();
    const cachePath = this.getCachePath(url);
    await writeFile(cachePath, JSON.stringify(data, null, 2), 'utf-8');
  }
}

// Rate limiter
class RateLimiter {
  constructor(delayMs) {
    this.delayMs = delayMs;
    this.lastRequest = 0;
  }

  async wait() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequest;
    if (timeSinceLastRequest < this.delayMs) {
      await new Promise(resolve => setTimeout(resolve, this.delayMs - timeSinceLastRequest));
    }
    this.lastRequest = Date.now();
  }
}

// Wikipedia API client
class WikipediaFetcher {
  constructor(config = CONFIG) {
    this.config = config;
    this.cache = new Cache(config.cacheDir);
    this.rateLimiter = new RateLimiter(config.rateLimit);
  }

  /**
   * Extract page title from Wikipedia URL
   */
  extractPageTitle(url) {
    // Handle various Wikipedia URL formats
    const patterns = [
      /wikipedia\.org\/wiki\/([^#?]+)/,
      /wikipedia\.org\/w\/index\.php\?title=([^&#]+)/
    ];

    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) {
        return decodeURIComponent(match[1]);
      }
    }

    throw new Error(`Could not extract page title from URL: ${url}`);
  }

  /**
   * Fetch page info from Wikipedia REST API (preferred method)
   * Returns standardized summary data with title, description, extract
   */
  async fetchPageInfoREST(title) {
    // Convert title to URL-safe format
    const encodedTitle = encodeURIComponent(title.replace(/ /g, '_'));
    const url = `${this.config.restApiEndpoint}/${encodedTitle}`;

    // Check cache first
    const cached = await this.cache.get(url);
    if (cached) {
      return { data: cached, source: 'cache' };
    }

    // Rate limit
    await this.rateLimiter.wait();

    // Fetch from REST API
    const response = await fetch(url, {
      headers: {
        'User-Agent': this.config.userAgent,
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      if (response.status === 404) {
        return { data: null, source: 'rest', error: 'not_found' };
      }
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    // Cache the response
    await this.cache.set(url, data);

    return { data, source: 'rest' };
  }

  /**
   * Fetch page info from Wikipedia Action API (fallback method)
   */
  async fetchPageInfoAction(title) {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      titles: title,
      prop: 'info|extracts|pageprops',
      inprop: 'url',
      exintro: true,
      explaintext: true,
      exsentences: 3,
      redirects: 1
    });

    const url = `${this.config.actionApiEndpoint}?${params}`;

    // Check cache first
    const cached = await this.cache.get(url);
    if (cached) {
      return { data: cached, source: 'cache' };
    }

    // Rate limit
    await this.rateLimiter.wait();

    // Fetch from API
    const response = await fetch(url, {
      headers: {
        'User-Agent': this.config.userAgent
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    // Cache the response
    await this.cache.set(url, data);

    return { data, source: 'action' };
  }

  /**
   * Validate a Wikipedia URL
   * Uses REST API as primary method, falls back to Action API if needed
   * Returns: { valid: boolean, exists: boolean, redirect: string|null, title: string, extract: string, description: string }
   */
  async validateUrl(url) {
    try {
      const title = this.extractPageTitle(url);

      // Try REST API first (preferred - better structured data)
      const restResult = await this.fetchPageInfoREST(title);

      if (restResult.error === 'not_found') {
        return {
          valid: true,
          exists: false,
          redirect: null,
          title: title,
          extract: null,
          description: null,
          error: 'Page does not exist'
        };
      }

      if (restResult.data) {
        // REST API successful - extract data
        const data = restResult.data;

        return {
          valid: true,
          exists: true,
          redirect: data.titles?.normalized !== data.titles?.canonical ? data.titles.normalized : null,
          title: data.title,
          extract: data.extract || null,
          description: data.description || null,
          canonicalUrl: data.content_urls?.desktop?.page || url,
          pageId: data.pageid,
          timestamp: data.timestamp
        };
      }

      // Fallback to Action API if REST fails
      const actionResult = await this.fetchPageInfoAction(title);
      const data = actionResult.data;

      const pages = data.query?.pages;
      if (!pages) {
        return {
          valid: false,
          exists: false,
          redirect: null,
          title: title,
          extract: null,
          description: null,
          error: 'Invalid API response'
        };
      }

      const page = Object.values(pages)[0];

      // Check if page exists (missing pages have negative IDs)
      if (page.missing !== undefined) {
        return {
          valid: true,
          exists: false,
          redirect: null,
          title: title,
          extract: null,
          description: null,
          error: 'Page does not exist'
        };
      }

      // Check for redirects
      const redirect = data.query?.redirects?.[0];

      return {
        valid: true,
        exists: true,
        redirect: redirect ? redirect.to : null,
        title: page.title,
        extract: page.extract || null,
        description: null,
        canonicalUrl: page.canonicalurl || url,
        pageId: page.pageid
      };
    } catch (error) {
      return {
        valid: false,
        exists: false,
        redirect: null,
        title: null,
        extract: null,
        description: null,
        error: error.message
      };
    }
  }

  /**
   * Validate multiple URLs in batch
   */
  async validateUrls(urls, onProgress) {
    const results = [];

    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      const result = await this.validateUrl(url);
      results.push({ url, ...result });

      if (onProgress) {
        onProgress(i + 1, urls.length, result);
      }
    }

    return results;
  }
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log(`
Wikipedia Fetcher - Validate Wikipedia URLs

Usage:
  node wikipedia-fetcher.js <url>                    Validate a single URL
  node wikipedia-fetcher.js --batch <url1> <url2>... Validate multiple URLs
  node wikipedia-fetcher.js --clear-cache            Clear the cache

Examples:
  node wikipedia-fetcher.js "https://en.wikipedia.org/wiki/Bronze_Age"
  node wikipedia-fetcher.js --batch "https://en.wikipedia.org/wiki/Han_dynasty" "https://en.wikipedia.org/wiki/Renaissance"
    `);
    process.exit(1);
  }

  const fetcher = new WikipediaFetcher();

  if (args[0] === '--clear-cache') {
    console.log('Clearing cache...');
    // Simple cache clear by deleting directory
    const { rmdir } = await import('fs/promises');
    try {
      await rmdir(CONFIG.cacheDir, { recursive: true });
      console.log('Cache cleared.');
    } catch (err) {
      console.log('No cache to clear.');
    }
    return;
  }

  if (args[0] === '--batch') {
    const urls = args.slice(1);
    console.log(`Validating ${urls.length} URLs...\n`);

    const results = await fetcher.validateUrls(urls, (current, total, result) => {
      const status = result.exists ? '✓' : '✗';
      console.log(`[${current}/${total}] ${status} ${result.title || 'Invalid URL'}`);
      if (result.redirect) {
        console.log(`  → Redirects to: ${result.redirect}`);
      }
      if (!result.exists && result.error) {
        console.log(`  → Error: ${result.error}`);
      }
    });

    console.log('\nSummary:');
    const valid = results.filter(r => r.exists).length;
    const invalid = results.filter(r => !r.exists).length;
    console.log(`  Valid: ${valid}`);
    console.log(`  Invalid: ${invalid}`);

  } else {
    const url = args[0];
    console.log(`Validating: ${url}\n`);

    const result = await fetcher.validateUrl(url);

    if (result.exists) {
      console.log('✓ Valid Wikipedia article');
      console.log(`  Title: ${result.title}`);
      if (result.redirect) {
        console.log(`  Redirect: ${result.redirect}`);
      }
      console.log(`  URL: ${result.canonicalUrl}`);
      if (result.extract) {
        console.log(`  Summary: ${result.extract.substring(0, 200)}...`);
      }
    } else {
      console.log('✗ Invalid or non-existent article');
      console.log(`  Error: ${result.error}`);
    }
  }
}

// Export for use as module
export { WikipediaFetcher, Cache, RateLimiter };

// Run CLI if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}
