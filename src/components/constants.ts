/**
 * Timeline SVG Constants
 */

// Padding for the SVG content
export const TIMELINE_PADDING = 20;

export const BLOCK_HEIGHT = 36;

export const SECTION_HEADER_PADDING = BLOCK_HEIGHT + 14;

export const BAR_GAP = 6;

export const LABEL_PADDING = 6;

/**
 * Period-type palette. Values mirror the CSS tokens in src/styles.css,
 * duplicated here so SVG fills can use concrete hex values (CSS vars
 * don't interpolate inside SVG attribute values in all contexts).
 */
export interface TypeColor {
  tint: string;
  ink: string;
}

export const TYPE_COLORS: Record<string, TypeColor> = {
  cultural: { tint: "#C9B38A", ink: "#6E5328" },
  political: { tint: "#9DA7A3", ink: "#3E4A46" },
  religious: { tint: "#B89BAE", ink: "#5A3F52" },
  social: { tint: "#A8B89A", ink: "#3F4E34" },
  economic: { tint: "#C49576", ink: "#6B3A22" },
  technological: { tint: "#8FA0AE", ink: "#2F4152" },
  person: { tint: "#B3A8B0", ink: "#473F45" },
};

const FALLBACK_TYPE_COLOR: TypeColor = { tint: "#BDB4A1", ink: "#4A4236" };

/** Pick a color pair for a period based on its (first) type. */
export function typeColor(types: string[]): TypeColor {
  const primary = types[0]?.toLowerCase();
  if (primary && primary in TYPE_COLORS) {
    return TYPE_COLORS[primary];
  }
  return FALLBACK_TYPE_COLOR;
}

/** Accent color used for selection/highlight states. */
export const ACCENT_COLOR = "#8E3F3F";
