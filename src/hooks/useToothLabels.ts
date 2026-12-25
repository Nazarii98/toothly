import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  ALL_TOOTH_IDS,
  HEALTHY_STATUS,
  type ToothId,
  type ToothStatus,
} from "../types";
import { placeOf, quadrantName, toothName } from "../utils/teeth";

const ADULT_TEETH = ALL_TOOTH_IDS.map((id) => ({ id }));

/** Spoken description of every tooth: number, name, place and status. */
export function useToothLabels(
  statuses: Record<ToothId, ToothStatus | undefined>,
  statusLabels: Record<string, string>,
  markedTeeth: ToothId[] | undefined,
  /** The teeth shown; `empty` is a place with no tooth. */
  teeth: { id: ToothId; empty?: boolean }[] = ADULT_TEETH,
): Record<ToothId, string> {
  const { t } = useTranslation();
  return useMemo(() => {
    const result: Record<ToothId, string> = {};
    for (const { id, empty } of teeth) {
      const status = statuses[id];
      const statusName = empty
        ? t("tooth.notYet")
        : status
          ? (statusLabels[status] ?? t("statuses.deletedStatus"))
          : statusLabels[HEALTHY_STATUS];
      const statusLabel = markedTeeth?.some(
        (marked) => placeOf(marked) === placeOf(id),
      )
        ? t("chart.changedThisDay", { status: statusName })
        : statusName;
      result[id] =
        `${t("tooth.title", { id })}, ${toothName(id, t)}, ${quadrantName(id, t)}, ${statusLabel}`;
    }
    return result;
  }, [statuses, statusLabels, markedTeeth, teeth, t]);
}
