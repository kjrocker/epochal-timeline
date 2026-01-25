/**
 * Timeline SVG Dimensions
 * These constants define the virtual and display size of the timeline SVG
 */

import { scaleOrdinal } from "d3-scale";
import { schemeCategory10 } from "d3-scale-chromatic";

// Nearly full viewport height (adjust based on your layout needs)
export const TIMELINE_HEIGHT = 800;

// Very large width for horizontal scrolling through time
export const TIMELINE_WIDTH = 2000;

// Padding for the SVG content
export const TIMELINE_PADDING = 20;

export const SECTION_HEADER_PADDING = 5;

export const BLOCK_HEIGHT = 20;

export const colorScale = scaleOrdinal(schemeCategory10);
