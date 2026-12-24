import { useCallback, useMemo } from "react";
import { useRouter } from "expo-router";
import { useProfileData } from "./useProfileData";
import { buildHistoryItems, type HistoryItem } from "../utils/historyItems";

/** Records of the current profile, shared by the calendar and the list. */
export function useHistoryRecords() {
  const profile = useProfileData();
  const { data, canEdit, toothCategoryMaps, globalCategoryMaps } = profile;
  const router = useRouter();

  const items = useMemo(() => buildHistoryItems(data), [data]);

  const getTitle = useCallback(
    (item: HistoryItem): string => {
      if (item.type === "global") {
        const { title, type } = item.data;
        return title || (globalCategoryMaps.labels[type] ?? type);
      }
      const { category, title } = item.data;
      return category
        ? (toothCategoryMaps.labels[category] ?? category)
        : (title ?? "—");
    },
    [toothCategoryMaps, globalCategoryMaps],
  );

  // Viewers cannot edit, so they get the read-only screens.
  const openItem = useCallback(
    (item: HistoryItem) => {
      if (item.type === "global") {
        if (!canEdit) return router.push("/global-detail");
        return router.push({
          pathname: "/edit-global",
          params: { id: item.data.id },
        });
      }
      if (!canEdit) {
        return router.push({
          pathname: "/tooth/[id]",
          params: { id: item.toothId },
        });
      }
      router.push({
        pathname: "/edit-record",
        params: { toothId: item.toothId, changeId: item.data.id },
      });
    },
    [canEdit, router],
  );

  return { ...profile, items, getTitle, openItem };
}
