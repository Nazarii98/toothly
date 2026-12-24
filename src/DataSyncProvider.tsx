import React, { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { useAuth } from "./AuthProvider";
import {
  getProfiles,
  getProfilesSnapshot,
  invalidateProfileCache,
  subscribeToProfiles,
} from "./store/profileStore";
import {
  getDataSnapshot,
  reloadProfileData,
  syncCurrentProfile,
} from "./store/teethStore";
import { subscribeToProfileAccess } from "./store/firestoreService";

export function DataSyncProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { currentId } = useSyncExternalStore(
    subscribeToProfiles,
    getProfilesSnapshot,
  );

  // Runs on sign-in and whenever the current profile changes for any reason
  useEffect(() => {
    if (user) void syncCurrentProfile();
  }, [user, currentId]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const unsubscribe = subscribeToProfileAccess(
      user.uid,
      async (access) => {
        try {
          // Compare with what is loaded: the first snapshot usually brings nothing new
          const known = await getProfiles();
          if (cancelled) return;
          const changed =
            known.length !== access.length ||
            access.some(
              (a) => known.find((p) => p.id === a.profileId)?.role !== a.role,
            );
          if (changed) {
            invalidateProfileCache();
            await getProfiles();
            if (cancelled) return;
          }
          // Also recovers from an offline start
          await syncCurrentProfile(true);
        } catch (e) {
          console.warn("Profile list was not refreshed:", e);
        }
      },
      (e) => console.warn("Profile access listener stopped:", e),
    );

    const appState = AppState.addEventListener("change", (s) => {
      if (s === "active" && getDataSnapshot().error) void reloadProfileData();
    });

    return () => {
      cancelled = true;
      unsubscribe();
      appState.remove();
    };
  }, [user]);

  return <>{children}</>;
}
