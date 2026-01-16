# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A French Revolution timeline visualization built with SolidJS. The app renders events and people on an SVG timeline with intelligent row packing to avoid overlaps.

## Development Commands

```bash
pnpm install          # Install dependencies
pnpm run dev          # Start dev server on port 3000
pnpm run build        # Build for production and type-check
pnpm run serve        # Preview production build
pnpm test             # Run tests with Vitest (TZ=UTC)
```

## Architecture

### Data Layer (`src/data/`)

Acts as the "backend" for the application, handling all data loading and non-visualization-related transformations. See `src/data/CLAUDE.md` for detailed documentation.

Loads static data from CSV files at build time, validates with Zod schemas, converts date strings to date ranges using `epochal`, and provides aggregated data through `getData()`, `getPeople()`, and `getEvents()` functions.

### Layout Algorithm (`src/lib/create-rows.ts`)

The `createRows()` function implements a greedy row-packing algorithm to layout overlapping time ranges:

1. Sorts items by start date
2. For each item, finds the first row where it doesn't overlap with the last item in that row
3. Creates new rows as needed
4. Returns an array of rows, where each row contains non-overlapping items

This is used to stack events/people vertically in the timeline without collisions.

### Dependencies

- **epochal** - Converts human-readable date strings (like "1789" or "July 14, 1789") into exact date ranges
- **d3-scale** - Creates time scales for mapping dates to SVG coordinates
- **d3-scale-chromatic** - Color schemes for visualization
- **Zod** - Runtime validation of CSV data

## Testing

Tests use Vitest with `TZ=UTC` to ensure consistent date handling across timezones. Test files are co-located with source files (e.g., `create-rows.test.ts`).

## Type Safety

TypeScript strict mode is enabled. Types are auto-generated from Zod schemas using `z.infer<>` for both `Person` and `Event` types.
