/**
 * Timeline SVG Constants
 */

import { scaleOrdinal } from "d3-scale";
import { schemeCategory10 } from "d3-scale-chromatic";

// Padding for the SVG content
export const TIMELINE_PADDING = 20;

export const SECTION_HEADER_PADDING = 32;

export const BLOCK_HEIGHT = 24;

export const BAR_GAP = 4;

export const LABEL_PADDING = 4;

export const colorScale = scaleOrdinal(schemeCategory10);
