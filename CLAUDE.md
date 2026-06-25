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

Loads the bundled timeline export at build time, validates with Zod schemas, parses date strings to half-open `Temporal.PlainDate` ranges, packs events into non-overlapping rows, and materializes expandable parent→child bands. Aggregated through `getGlobalData()` (plus the legacy `getData()` / `getPeople()` / `getEvents()` helpers).

### Expandable bands + semantic zoom

Layer-0 parents with ≥3 child reigns (e.g. The Papacy) render as **expandable bands** that reveal detail across a 4-rung level-of-detail (LOD) ladder as you zoom. Overlap resolution and child materialization happen in the data layer (`src/data/CLAUDE.md`); the LOD rung logic is in `src/lib/lod.ts`; the visual language is documented in `docs/STYLE_GUIDE.md` §6.5.

### Dependencies

- **epochal** - Converts human-readable date strings (like "1789" or "July 14, 1789") into exact date ranges
- **d3-scale** - Creates time scales for mapping dates to SVG coordinates
- **d3-scale-chromatic** - Color schemes for visualization
- **Zod** - Runtime validation of CSV data

## Testing

Tests use Vitest with `TZ=UTC` to ensure consistent date handling across timezones. Test files are co-located with source files (e.g., `create-rows.test.ts`).

## Type Safety

TypeScript strict mode is enabled. Types are auto-generated from Zod schemas using `z.infer<>` for both `Person` and `Event` types.
