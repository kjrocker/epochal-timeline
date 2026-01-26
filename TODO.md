# Timeline UI Overhaul - TODO

> Dev server: `pnpm run dev` at http://localhost:3000

## Phase 1: Core Readability (Priority) - COMPLETE

### 1. Add visible labels to timeline bars
- [x] Increase `BLOCK_HEIGHT` to accommodate text (24px)
- [x] Add `<text>` elements inside bars with period names
- [x] Add `<clipPath>` to prevent text overflow
- [x] Native `<title>` tooltip fallback for truncated labels
- [x] Increase `BAR_GAP` for visual breathing room (4px)

### 2. Add x-axis with major/minor tick marks
- [x] Created `TimeAxis` component using d3 scale.ticks()
- [x] Major ticks with year labels (500-year intervals)
- [x] Minor ticks between major ticks
- [x] BCE/CE date formatting
- [ ] Consider sticky axis header for horizontal scroll (future)

## Phase 2: Layout & Responsiveness - COMPLETE

### 3. Make timeline container responsive
- [x] Height calculated from section content via `calculateTimelineHeight()`
- [x] Width uses `MIN_TIMELINE_WIDTH` constant (2000px)
- [x] Container uses `max-height: 80vh` with overflow scroll
- [x] Horizontal and vertical scroll working

### 4. Improve section headers
- [x] Bolder section labels (font-weight 600, 14px)
- [x] Lighter section divider lines (#e5e7eb)

## Phase 3: Accessibility - COMPLETE

### 5. Add accessibility features
- [x] `role="img"` on SVG with `aria-labelledby`
- [x] `<title>` and `<desc>` elements for screen readers
- [x] `role="group"` on sections with `aria-label`
- [x] `role="listitem"` on each bar
- [x] `aria-label` on bars with formatted dates (e.g., "Minoan civilization, from 2700 BCE to 1100 BCE")
- [x] `tabindex="0"` on bars for keyboard navigation
- [x] CSS focus styles for keyboard users
- [x] Visual text labels hidden from screen readers (`aria-hidden`)

## Phase 4: Polish & Fixes - COMPLETE

### 6. Fix scrolling behavior
- [x] Remove separate vertical scroll container - timeline scrolls with page
- [x] Removed `max-height` and `overflow-y` from container

### 7. Improve axis and spacing
- [x] Increased top padding (AXIS_TOTAL_HEIGHT = 36)
- [x] Added bottom axis with tick marks mirroring top axis

### 8. Fix truncated bar tooltips
- [x] Added `<title>` element inside each `<rect>` with full period name
- [x] Text labels have `pointer-events: none` so tooltip shows when hovering text
- [x] Native browser tooltip shows on hover anywhere on bar

### 9. Fix bottom axis overlap
- [x] Added `BOTTOM_PADDING = 40` between last section and bottom axis

## Future Considerations (Out of Scope for Now)
- Zoom controls
- Click-to-detail panel
- Color scheme customization
- Legend/key
- "Jump to date" navigation
- Sticky axis header
