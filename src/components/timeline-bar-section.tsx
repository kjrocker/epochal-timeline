import { ScaleTime } from "d3-scale";
import { For } from "solid-js";
import { BLOCK_HEIGHT, colorScale, SECTION_HEADER_PADDING } from "./constants";

export interface BarSection {
  type: "bar";
  label: string;
  data: { id: string; name: string; start: Date; end: Date }[][];
}

export const getTotalHeight = (section: BarSection) =>
  section.data.length * (BLOCK_HEIGHT + 2) + SECTION_HEADER_PADDING;

export const getItemStartY = (index: number, startHeight: number) => {
  return SECTION_HEADER_PADDING + index * (BLOCK_HEIGHT + 2) + startHeight;
};

export const BarSectionRenderer = (props: {
  x: ScaleTime<number, number, never>;
  label: string;
  data: { id: string; name: string; start: Date; end: Date }[][];
  startHeight: number;
}) => {
  return (
    <>
      <line
        x1={1}
        x2={100000}
        y1={props.startHeight}
        y2={props.startHeight}
        stroke="black"
      />

      <For each={props.data}>
        {(row, idx) => (
          <For each={row}>
            {(person) => {
              return (
                <rect
                  x={props.x(person.start)}
                  y={getItemStartY(idx(), props.startHeight)}
                  height={BLOCK_HEIGHT}
                  width={props.x(person.end) - props.x(person.start)}
                  fill={colorScale(person.id)}
                >
                  <title>{person.name}</title>
                </rect>
              );
            }}
          </For>
        )}
      </For>
      <text x={10} y={props.startHeight + BLOCK_HEIGHT}>
        {props.label}
      </text>
    </>
  );
};
