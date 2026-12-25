import React from "react";
import { Defs } from "react-native-svg";
import type { ToothStatuses } from "../../chartHistory";
import type { ToothId } from "../../types";
import { UNKNOWN_COLOR } from "../../utils/colors";
import { ChartBackdrop } from "./ChartBackdrop";
import type { ChartModel, Jaw } from "./chartModel";
import { CHART_HEIGHT, CHART_WIDTH } from "./geometry";
import { svgMarkup } from "./svgMarkup";
import { kindOf, StatusTint, ToothDrawing } from "./ToothDrawing";

const JAWS: Jaw[] = ["upper", "lower"];

const tintId = (tooth: ToothId) => `state${tooth}`;

/** The whole chart as one SVG picture for a document on white paper. */
export function chartMarkup(
  chart: ChartModel,
  statuses: ToothStatuses,
  statusColors: Record<string, string>,
): string {
  const colorOf = (tooth: ToothId) => {
    const status = statuses[tooth];
    return status && (statusColors[status] ?? UNKNOWN_COLOR);
  };
  const jaws = JAWS.map((jaw) => {
    const { teeth } = chart[jaw];
    // Neighbours cover the outline of a tooth to come, as on the screen.
    const drawn = [...teeth].sort(
      (a, b) => Number(!!b.empty) - Number(!!a.empty),
    );
    return svgMarkup(
      <>
        <Defs>
          {teeth.map(({ id }) => {
            const color = colorOf(id);
            return (
              color && (
                <StatusTint
                  key={id}
                  id={tintId(id)}
                  color={color}
                  kind={kindOf(statuses[id])}
                  print
                />
              )
            );
          })}
        </Defs>
        <ChartBackdrop jaw={chart[jaw]} />
        {drawn.map((shape) => (
          <ToothDrawing
            key={shape.id}
            shape={shape}
            kind={kindOf(statuses[shape.id])}
            tintId={colorOf(shape.id) && tintId(shape.id)}
            tintColor={colorOf(shape.id)}
            pressed={false}
            print
          />
        ))}
      </>,
    );
  });
  const numbers = [...chart.upper.teeth, ...chart.lower.teeth]
    .filter((tooth) => !tooth.empty)
    .map(
      ({ id, number: [x, y] }) =>
        `<text x="${x}" y="${y}" dy="1.2" font-size="3.6" text-anchor="middle">${id}</text>`,
    );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}">${jaws.join("")}${numbers.join("")}</svg>`;
}
