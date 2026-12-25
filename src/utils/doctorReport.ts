import i18n from "../i18n";
import { buildChartHistory, getStatusesAt } from "../chartHistory";
import { chartMarkup } from "../components/chart2d/chartMarkup";
import { chartOf } from "../components/chart2d/chartModel";
import { CHART_HEIGHT, CHART_WIDTH } from "../components/chart2d/geometry";
import { escapeHtml as esc } from "../components/chart2d/svgMarkup";
import type { Profile } from "../store/profileStore";
import {
  ALL_TOOTH_IDS,
  buildGlobalCategoryMaps,
  buildStatusMaps,
  buildToothCategoryMaps,
  ERUPTED_STATUS,
  SHED_STATUS,
  type AppData,
} from "../types";
import { milkPlaces, parseBirthDate } from "./childTeeth";
import { UNKNOWN_COLOR } from "./colors";
import { dentitionAt, toothToCome } from "./dentition";
import {
  buildHistoryItems,
  formatDay,
  toDayKey,
  type HistoryItem,
} from "./historyItems";
import { formatLongDate, isTypeName } from "./recordForm";
import { milkToothOf, toothName } from "./teeth";
import { describeRecord } from "./toothRecords";

/** On paper, in points */
const CHART_SIZE = {
  width: 176,
  height: Math.round((176 * CHART_HEIGHT) / CHART_WIDTH),
};

const STYLE = `
@page { size: A4; margin: 14mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font: 9.5pt/1.4 -apple-system, Roboto, sans-serif; color: #1c2b27; }
h1 { margin: 0; font-size: 20pt; line-height: 1.2; }
h2 { margin: 0 0 6pt; font-size: 13pt; break-after: avoid; }
p { margin: 3pt 0 0; }
.muted { color: #5d6b66; }
/* iOS cuts rows between pages in a flex box, and gets a float in percent wrong. */
.now { margin: 16pt 0 20pt; }
.now::after { content: ""; display: block; clear: both; }
.chart { float: left; width: ${CHART_SIZE.width}pt; }
.chart svg { display: block; width: ${CHART_SIZE.width}pt; height: ${CHART_SIZE.height}pt; }
.chart text { font-family: -apple-system, Roboto, sans-serif; fill: #1c2b27; }
.states { margin-left: ${CHART_SIZE.width + 16}pt; }
.row { display: grid; padding: 4pt 0; border-bottom: 0.5pt solid #d5dbd8; break-inside: avoid; }
.row > div { min-width: 0; overflow-wrap: anywhere; }
.state-row { grid-template-columns: 1fr 66pt 75pt; column-gap: 5pt; }
.history-row { grid-template-columns: 76pt 1.6fr 1fr 1.3fr; column-gap: 8pt; }
.head { font-size: 9pt; font-weight: 600; color: #5d6b66; break-after: avoid; }
.date { white-space: nowrap; }
.state { padding-left: 13pt; }
.note { white-space: pre-wrap; }
.dot { display: inline-block; width: 8pt; height: 8pt; margin: 0 5pt 0 -13pt; border-radius: 50%; border: 0.5pt solid rgba(0, 0, 0, 0.35); }
`;

/** Rows are blocks, not a table: iOS cuts table rows in two between pages. */
const table = (kind: string, heads: string[], rows: string[][]): string =>
  [heads.map((head) => cell(esc(head))), ...rows]
    .map(
      (cells, i) =>
        `<div class="row ${kind}${i ? "" : " head"}">${cells.join("")}</div>`,
    )
    .join("");

const cell = (html: string, className = "") =>
  `<div${className && ` class="${className}"`}>${html}</div>`;

/** The records of a profile as a page to print, in any language of the app. */
export function doctorReportHtml(
  profile: Profile,
  data: AppData,
  language: string,
  now = new Date(),
): string {
  const t = i18n.getFixedT(language);
  const statusMaps = buildStatusMaps(data.customStatuses, (k) =>
    t(`statusLabels.${k}`),
  );
  const toothMaps = buildToothCategoryMaps(data.customToothCategories, (k) =>
    t(`categoryLabels.${k}`),
  );
  const globalMaps = buildGlobalCategoryMaps(data.customGlobalCategories, (k) =>
    t(`globalProcedureTypes.${k}`),
  );
  const { teeth } = data;
  const { child } = profile;

  const months = t("history.monthsShort", { returnObjects: true }) as string[];
  const dateOf = (dayKey: string) =>
    formatDay(dayKey, language, months, "medium");
  const toothCell = (id: string) =>
    cell(`<b>${id}</b> <span class="muted">${esc(toothName(id, t))}</span>`);

  // Chart and present state
  const history = buildChartHistory(teeth);
  const statuses = getStatusesAt(history, null);
  const dentition = dentitionAt(teeth, child, null);
  const milkToCome =
    child && dentition
      ? milkPlaces(
          dentition,
          (place) => toothToCome(place, teeth, child, null) !== place,
        )
      : undefined;
  const chart = chartMarkup(
    chartOf(dentition, milkToCome),
    statuses,
    statusMaps.borderColors,
  );
  const states = ALL_TOOTH_IDS.flatMap((place) => [place, milkToothOf(place)])
    .filter((id) => id !== null)
    .flatMap((id) => {
      const status = statuses[id];
      if (!status || status === SHED_STATUS || status === ERUPTED_STATUS) {
        return [];
      }
      const color = statusMaps.borderColors[status] ?? UNKNOWN_COLOR;
      const label = statusMaps.labels[status] ?? t("statuses.deletedStatus");
      return [
        [
          toothCell(id),
          cell(
            `<span class="dot" style="background:${esc(color)}"></span>&#8288;${esc(label)}`,
            "state",
          ),
          cell(
            esc(dateOf(toDayKey(new Date(history.changes[id][0].at)))),
            "date",
          ),
        ],
      ];
    });

  // History
  const describe = (item: HistoryItem) => {
    if (item.type === "tooth") {
      return describeRecord(item.data, statusMaps, toothMaps, t);
    }
    const { title, type, notes } = item.data;
    const label = globalMaps.labels[type] ?? t("statuses.deletedCategory");
    // A name that only repeats the type may be in another language.
    const own = title.trim() && !isTypeName(title, type, globalMaps);
    return {
      title: own ? title : label,
      detail: own ? label : undefined,
      notes,
    };
  };
  const records = buildHistoryItems(data).map((item) => {
    const { title, detail, notes } = describe(item);
    return [
      cell(esc(dateOf(item.dayKey)), "date"),
      item.type === "tooth"
        ? toothCell(item.toothId)
        : cell(esc(t("history.wholeMouth"))),
      cell(
        esc(title) +
          (detail ? `<br><span class="muted">${esc(detail)}</span>` : ""),
      ),
      cell(esc(notes ?? ""), "note"),
    ];
  });

  const born =
    profile.birthDate &&
    `${t("report.born")}: ${formatLongDate(parseBirthDate(profile.birthDate), language, t)}`;
  const made = `${t("report.made")}: ${formatLongDate(now, language, t)}`;

  return `<!DOCTYPE html>
<html lang="${language}">
<head><meta charset="utf-8"><title>${esc(profile.name)}</title><style>${STYLE}</style></head>
<body>
<p class="muted">${esc(t("report.title"))}</p>
<h1>${esc(profile.name)}</h1>
<p>${[born, made]
    .filter((s): s is string => !!s)
    .map(esc)
    .join(" · ")}</p>
<p class="muted">${esc(t("report.source"))}</p>
<div class="now">
<div class="chart">${chart}</div>
<div class="states"><h2>${esc(t("report.now"))}</h2>${
    states.length
      ? table(
          "state-row",
          [t("report.tooth"), t("report.state"), t("report.since")],
          states,
        )
      : `<p>${esc(t("report.noStates"))}</p>`
  }</div>
</div>
<h2>${esc(t("report.history"))}</h2>
${
  records.length
    ? table(
        "history-row",
        [
          t("report.date"),
          t("report.tooth"),
          t("report.record"),
          t("report.notes"),
        ],
        records,
      )
    : `<p>${esc(t("report.noRecords"))}</p>`
}
</body>
</html>`;
}
