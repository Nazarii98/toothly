import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  ALL_TOOTH_IDS,
  HEALTHY_STATUS,
  type ToothId,
  type ToothStatus,
} from "../types";

/** Spoken description of every tooth: number, name, place and status. */
export function useToothLabels(
  statuses: Record<ToothId, ToothStatus | undefined>,
  statusLabels: Record<string, string>,
  markedTeeth: ToothId[] | undefined,
): Record<ToothId, string> {
  const { t } = useTranslation();
  return useMemo(() => {
    const result: Record<ToothId, string> = {};
    for (const id of ALL_TOOTH_IDS) {
      const status = statuses[id];
      const statusName = status
        ? (statusLabels[status] ?? t("statuses.deletedStatus"))
        : statusLabels[HEALTHY_STATUS];
      const statusLabel = markedTeeth?.includes(id)
        ? t("chart.changedThisDay", { status: statusName })
        : statusName;
      result[id] =
        `${t("tooth.title", { id })}, ${t(`toothNames.${id[1]}`)}, ${t(`quadrantLabels.${id[0]}`)}, ${statusLabel}`;
    }
    return result;
  }, [statuses, statusLabels, markedTeeth, t]);
}
