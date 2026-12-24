import type { TFunction } from "i18next";
import { HEALTHY_STATUS, type StatusMaps, type ToothStatus } from "../types";
import { UNKNOWN_COLOR } from "./colors";

/** Name and dot colour of a tooth's state; without one the tooth is healthy. */
export function describeState(
  status: ToothStatus | undefined,
  { labels, borderColors }: Pick<StatusMaps, "labels" | "borderColors">,
  t: TFunction,
): { label: string; color: string } {
  return status
    ? {
        label: labels[status] ?? t("statuses.deletedStatus"),
        color: borderColors[status] ?? UNKNOWN_COLOR,
      }
    : { label: labels[HEALTHY_STATUS], color: borderColors[HEALTHY_STATUS] };
}
