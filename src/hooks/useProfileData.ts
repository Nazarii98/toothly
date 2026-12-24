import { useMemo, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { AccessRole } from "../store/firestoreService";
import {
  getProfilesSnapshot,
  subscribeToProfiles,
  type Profile,
} from "../store/profileStore";
import {
  getDataSnapshot,
  reloadProfileData,
  subscribeToData,
} from "../store/teethStore";
import {
  buildGlobalCategoryMaps,
  buildStatusMaps,
  buildToothCategoryMaps,
  GLOBAL_PROCEDURE_TYPES,
  STATUS_LABELS,
  TOOTH_CATEGORY_LABELS,
  type AppData,
  type StatusMaps,
} from "../types";

export interface ProfileData {
  data: AppData | null;
  role: AccessRole;
  canEdit: boolean;
  profiles: Profile[];
  profileId: string | null;
  profileName: string;
  statusMaps: StatusMaps;
  toothCategoryMaps: StatusMaps;
  globalCategoryMaps: StatusMaps;
  loading: boolean;
  error: Error | null;
  reload: () => Promise<void>;
}

const NO_PROFILES: Profile[] = [];

export function useProfileData(): ProfileData {
  const { t } = useTranslation();
  const { profiles, currentId } = useSyncExternalStore(
    subscribeToProfiles,
    getProfilesSnapshot,
  );
  const sync = useSyncExternalStore(subscribeToData, getDataSnapshot);

  // While switching profiles the store may still hold the previous profile's data
  const data = sync.profileId === currentId ? sync.data : null;
  const error = sync.error;
  const profile = profiles?.find((p) => p.id === currentId);
  // Unknown role: least privilege
  const role = (profile?.role as AccessRole | undefined) ?? "viewer";

  const customStatuses = data?.customStatuses;
  const statusMaps = useMemo(
    () =>
      buildStatusMaps(
        customStatuses,
        localize(STATUS_LABELS, (k) => t(`statusLabels.${k}`)),
      ),
    [customStatuses, t],
  );

  const customToothCategories = data?.customToothCategories;
  const toothCategoryMaps = useMemo(
    () =>
      buildToothCategoryMaps(
        customToothCategories,
        localize(TOOTH_CATEGORY_LABELS, (k) => t(`categoryLabels.${k}`)),
      ),
    [customToothCategories, t],
  );

  const customGlobalCategories = data?.customGlobalCategories;
  const globalCategoryMaps = useMemo(
    () =>
      buildGlobalCategoryMaps(
        customGlobalCategories,
        localize(GLOBAL_PROCEDURE_TYPES, (k) => t(`globalProcedureTypes.${k}`)),
      ),
    [customGlobalCategories, t],
  );

  return {
    data,
    role,
    canEdit: role === "owner" || role === "editor",
    profiles: profiles ?? NO_PROFILES,
    profileId: currentId,
    profileName: profile?.name ?? "",
    statusMaps,
    toothCategoryMaps,
    globalCategoryMaps,
    loading: !data && !error,
    error,
    reload: reloadProfileData,
  };
}

function localize(
  defaults: Record<string, string>,
  label: (key: string) => string,
): Record<string, string> {
  return Object.fromEntries(Object.keys(defaults).map((k) => [k, label(k)]));
}
