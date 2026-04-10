# Style Guide

The visual language of Epochal Timeline is **archival / museum** — a leather-bound almanac laid flat on a library table. Warm bone canvas, desaturated earth tones, Fraunces serif display paired with Inter sans UI, restrained ornament.

This guide documents the system so new components stay coherent. When in doubt: **read from tokens, write nothing by hand.**

---

## 1. Design tokens

All tokens live in `src/styles.css` under Tailwind's `@theme` block. Never hard-code hex values in components — reference the token, either as a CSS variable (`var(--color-bone)`) or as a Tailwind utility (`bg-bone`, `text-ink-soft`).

### Surfaces & ink

| Token | Hex | Use |
| --- | --- | --- |
| `--color-bone` | `#F5EFE4` | Page + canvas background |
| `--color-bone-deep` | `#ECE4D3` | Alternating section band, chip backgrounds |
| `--color-ivory` | `#FBF7EC` | Drawer panel, raised surfaces |
| `--color-ink` | `#2A2620` | Primary text, strong rules |
| `--color-ink-soft` | `#5B5349` | Secondary text, axis labels, milestone lines |
| `--color-ink-faint` | `#9A9185` | Tertiary/placeholder text, disabled |
| `--color-rule` | `#D8CEBB` | Hairline borders, axis line |
| `--color-rule-soft` | `#E8DFCB` | Minor ticks, very subtle dividers |

Rules:
- Body background is always `--color-bone`. A surface that sits "on top of" the canvas (the drawer, a modal card) uses `--color-ivory` with a `--color-rule` hairline border — **never** a drop shadow.
- Alternating section rhythm uses `--color-bone-deep` at ~55% opacity with `mix-blend-mode: multiply` so it reads through the paper grain.
- Text color is always one of ink / ink-soft / ink-faint. No pure black, no cool grays.

### Period-type palette

Bars and type chips are colored by **period type** (not by continent — continent is conveyed by section layout). Each type has a light `tint` (fills) and a dark `ink` (text, borders).

| Type | Token prefix | Tint | Ink |
| --- | --- | --- | --- |
| cultural | `--color-cultural-*` | `#C9B38A` ochre | `#6E5328` |
| political | `--color-political-*` | `#9DA7A3` slate | `#3E4A46` |
| religious | `--color-religious-*` | `#B89BAE` heather | `#5A3F52` |
| social | `--color-social-*` | `#A8B89A` moss | `#3F4E34` |
| economic | `--color-economic-*` | `#C49576` terracotta | `#6B3A22` |
| technological | `--color-technological-*` | `#8FA0AE` dusty blue | `#2F4152` |

For SVG attribute contexts where CSS variables don't interpolate reliably, use the parallel JS constants in `src/components/constants.ts`:

```ts
import { typeColor, TYPE_COLORS } from "./constants";

const { tint, ink } = typeColor(period.type); // first type wins
```

`typeColor([])` or unknown types returns a neutral `{ tint: "#BDB4A1", ink: "#4A4236" }` fallback.

### Interaction

| Token | Hex | Use |
| --- | --- | --- |
| `--color-accent` | `#8E3F3F` brick | Selection ring, link color, hover accent |
| `--color-accent-ink` | `#5A1F1F` | Link visited / pressed |
| `--color-focus` | `#6B4A2B` warm brown | **All** focus outlines — never blue |

Rule: the accent is scarce. It marks the *selected* thing (one bar, one link) and nothing else. Don't use it for ambient decoration.

---

## 2. Typography

Two typefaces, loaded via Google Fonts in `index.html`:

- **Fraunces** (variable, `opsz 9..144`) — display serif. Titles, section labels, drawer period name, axis year labels, milestone labels, navigational nav-tags.
- **Inter** — UI sans. Drawer body copy, bar labels, tag pills, buttons, uppercase section headings.

Tokens:

| Token | Purpose |
| --- | --- |
| `--font-display` | Fraunces stack |
| `--font-sans` | Inter stack |
| `--text-xs` … `--text-4xl` | Fluid Utopia scale (unchanged) |
| `--text-section` | `clamp(1.25rem, 1rem + 0.6vw, 1.6rem)` — section labels |
| `--text-title` | `clamp(1.75rem, 1.2rem + 1.4vw, 2.5rem)` — page title |

### Voice by role

| Role | Family | Style | Weight | Size | Notes |
| --- | --- | --- | --- | --- | --- |
| Page title | display | roman | 600 | `--text-title` | `letter-spacing: -0.01em` |
| Page subtitle | display | italic | 400 | `text-sm` | `--color-ink-soft` |
| Section label | display | italic | 500 | `--text-section` | Followed by a hairline rule |
| Drawer period title | display | roman | 600 | `1.5rem` | `letter-spacing: -0.01em` |
| Drawer section heading | sans | uppercase | 600 | `text-xs` | `letter-spacing: 0.12em`, `--color-ink-soft` |
| Drawer body | sans | roman | 400 | `text-sm` | `--color-ink` |
| Bar label | sans | roman | 500 | `13px` | `--type-*-ink` fill, never white |
| Axis year label | display | roman | 500 | `11px` | `font-variant-caps: small-caps`, `letter-spacing: 0.08em` |
| Milestone label | display | italic | 400 | `10px` | Becomes roman 600 on hover |
| Nav-tag (overlap/nearby) | display | italic | 400 | `text-sm` | Hovers to `--color-accent` |
| Wikipedia link | display | italic | 400 | `text-sm` | `--color-accent` text, subtle underline |

### Rules

- **Drop shadows on text are forbidden.** The dark-on-light contrast is strong enough. The old `text-shadow` on bar labels is gone and shouldn't come back.
- **No rotated text.** Labels stay horizontal (see `memory/feedback_visual_style.md`). If a label won't fit horizontally, clip it — don't rotate it.
- **No cool grays.** Secondary text is `--color-ink-soft`, not `text-gray-500`.
- Uppercase section headings in the drawer use letterspacing `0.12em`. Axis year labels use `0.08em`. Small-caps letterspacing is `0.08em`.

---

## 3. Geometry

Defined in `src/components/constants.ts`:

```ts
BLOCK_HEIGHT = 36           // bar row height
BAR_GAP = 6                 // vertical gap between rows
SECTION_HEADER_PADDING = BLOCK_HEIGHT + 14   // 50
LABEL_PADDING = 6           // inset for bar text
TIMELINE_PADDING = 20       // left/right padding inside the SVG
```

Other geometric conventions:

- **Corner radius:** bars use `rx/ry = 2`. Tag pills use `border-radius: 2px`. Nothing is more rounded than that — pills are *rectangles*, not capsules, to keep the engraved/print feel.
- **Hairlines:** `1px solid var(--color-rule)` for divisions, `1px solid var(--color-rule-soft)` when it should feel like a whisper.
- **Bar border:** every bar carries a `1px` `type-*-ink` stroke at `stroke-opacity="0.35"`. Selection replaces this with a `2px` full-opacity `--color-accent` stroke.

---

## 4. Component patterns

### Bar (timeline period)

```tsx
<rect
  fill={colors().tint}
  stroke={isHighlighted() ? ACCENT_COLOR : colors().ink}
  stroke-width={isHighlighted() ? 2 : 1}
  stroke-opacity={isHighlighted() ? 1 : 0.35}
  rx={2} ry={2}
/>
{/* One-sided inner shadow — 2px high, 8% ink, top edge */}
<rect fill={colors().ink} opacity={0.08} height={2} ... />
<text fill={colors().ink} font-size="13" font-family="var(--font-sans)">
  {name}
</text>
```

- Hover: `filter: saturate(1.15) brightness(1.05)` — warm, not harsh.
- Focus: stroke → `--color-focus`, width `2.5px`, full opacity.
- Selected: stroke → `--color-accent`, plus the pulsing `beaconRing` in accent.

### Tag pills (drawer)

Four flavors, each with a distinct semantic:

| Flavor | Background | Border | Text | Used for |
| --- | --- | --- | --- | --- |
| **Type pill** | `{type-tint}66` (40% alpha) | none | `{type-ink}` | Period type labels — ties visually to the bar color |
| **Grouping pill** | `--color-bone-deep` | solid `--color-rule` | `--color-ink` | Continents — neutral categorical chips |
| **Region pill** | transparent | **dashed** `--color-rule` | `--color-ink` | Regions — visually subordinate to continents |
| **Nav-tag** | transparent | none | `--color-ink` → `--color-accent` on hover | Overlapping / nearby periods — these are links, not labels, so they're italic Fraunces, not pills |

Rule of thumb: **labels are pills, links are italics.** Don't mix.

### Drawer panel

- Background: `--color-ivory` (warmer than the canvas so it separates).
- Border: 1px `--color-rule` on the left edge. **No box-shadow.**
- Open animation: `drawer-slide-in` keyframe, 220ms ease-out, `translateX(16px) → 0` with opacity fade. Already respects `prefers-reduced-motion` via the global rule.
- Sections are spaced with `space-y-5`, padded `px-5 py-4`. The Wikipedia link is separated by a `--color-rule` top border.

### Buttons

- Default: no background, `--color-ink-soft` text, `border-radius: 2px`.
- Hover: `--color-bone-deep` background.
- Focus: `box-shadow: 0 0 0 2px var(--color-focus)` — no ring utility, hand-roll it to keep it warm brown.

---

## 5. Motion

Sparingly.

| Where | Duration | Easing | Reason |
| --- | --- | --- | --- |
| Bar hover (filter) | 150ms | ease | Tactile feedback |
| Tag hover (color/bg) | 150ms | ease | Small affordance |
| Drawer open | 220ms | ease-out | Gives the panel weight |
| Milestone line hover (stroke-width) | 150ms | ease | Highlight on probe |
| Beacon ring (selected bar) | 1.4s | ease-out, infinite | Locate the selection |

All transitions and animations automatically collapse to `0.001ms` under `prefers-reduced-motion: reduce` — a single global rule in `styles.css` handles this. **Don't add component-level reduced-motion guards;** rely on the global.

---

## 6. Canvas + paper grain

The timeline SVG paints two rects before anything else:

1. A `var(--color-bone)` fill covering the full viewBox.
2. A `--color-ink` fill with the `#paper-grain` filter (SVG `feTurbulence` + `feColorMatrix` at ~5% alpha) layered on top.

Defined inline in `src/components/timeline-content.tsx` as `<defs>`. It stays crisp at any zoom level because it's vector. A matching `.paper-grain` utility class in `styles.css` uses the same turbulence as a data-URI background for HTML contexts — prefer the SVG filter when you're already inside an SVG.

---

## 7. Dos & don'ts

**Do**
- Read from tokens. CSS variables in HTML/CSS contexts, JS constants in SVG attribute contexts.
- Use Fraunces for anything that *names* a thing (title, section, period, year). Use Inter for anything that *describes* or *labels UI*.
- Keep rule widths at 1px. When you want a stronger divider, darken the color, don't thicken the stroke.
- Use `--color-focus` for every focus state.
- Use dark-on-light for bar text.

**Don't**
- Add bright / saturated colors (red, lime, royal blue). The only saturated color in the system is `--color-accent` brick, and it is scarce.
- Add `text-shadow` to anything — the contrast is already sufficient.
- Rotate text.
- Use Tailwind gray utilities (`text-gray-500`, `bg-gray-200`, `border-gray-300`). They're cool-toned and clash with the bone palette. Use the ink/rule tokens instead.
- Add box-shadows. Use hairline borders for separation.
- Introduce a new typeface. The system is two faces; keep it that way.
- Use the accent color for anything that isn't a selected state or a link.

---

## 8. Files to know

| File | Role |
| --- | --- |
| `src/styles.css` | Tokens, global body styles, keyframes, reduced-motion rule |
| `index.html` | Fraunces + Inter `<link>` tags |
| `src/components/constants.ts` | Geometry constants, `TYPE_COLORS`, `typeColor()`, `ACCENT_COLOR` |
| `src/components/timeline-content.tsx` | Canvas rect + paper-grain filter definition |
| `src/components/timeline-bar-section.tsx` | Bar rendering, alternating band, highlight logic |
| `src/components/timeline-bar-section.module.css` | Bar hover/focus, beacon ring |
| `src/components/section-label-overlay.tsx` | HTML overlay for Fraunces section labels |
| `src/components/time-axis.tsx` | Small-caps year labels, warm rules |
| `src/components/milestone-lines.tsx` + `.module.css` | Dashed milestone lines, italic labels |
| `src/components/viewport-slider.tsx` | Warm-palette pan/zoom control |
| `src/components/period-drawer.tsx` | Ivory panel, tag pill variants, nav-tags |
| `src/routes/index.tsx` | Page title block with hairline rule |
