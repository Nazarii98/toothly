import { useCallback, useMemo } from "react";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "../AuthProvider";
import { useProfileData } from "./useProfileData";
import { buildHistoryItems, type HistoryItem } from "../utils/historyItems";
import { describeRecord, type RecordSummary } from "../utils/toothRecords";

/** Records of the current profile and how to show and open them. */
export function useHistoryRecords() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const profile = useProfileData();
  const { data, statusMaps, toothCategoryMaps, globalCategoryMaps } = profile;
  const router = useRouter();
  const ownEmail = user?.email;

  const items = useMemo(() => buildHistoryItems(data), [data]);

  const describe = useCallback(
    (item: HistoryItem): RecordSummary & { author?: string } => {
      if (item.type === "global") {
        const { title, type, notes } = item.data;
        const typeLabel =
          globalCategoryMaps.labels[type] ?? t("statuses.deletedCategory");
        return {
          title: title || typeLabel,
          detail: title && title !== typeLabel ? typeLabel : undefined,
          notes: notes || undefined,
        };
      }
      const { changedByEmail } = item.data;
      return {
        ...describeRecord(item.data, statusMaps, toothCategoryMaps, t),
        author:
          changedByEmail && changedByEmail !== ownEmail
            ? changedByEmail
            : undefined,
      };
    },
    [statusMaps, toothCategoryMaps, globalCategoryMaps, ownEmail, t],
  );

  // Both screens are read-only for viewers.
  const openItem = useCallback(
    (item: HistoryItem) =>
      item.type === "global"
        ? router.push({
            pathname: "/edit-global",
            params: { id: item.data.id },
          })
        : router.push({
            pathname: "/edit-record",
            params: { toothId: item.toothId, changeId: item.data.id },
          }),
    [router],
  );

  return { ...profile, items, describe, openItem };
}
