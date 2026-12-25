import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { DentalChart } from "../../src/components/DentalChart";
import type { PresetName } from "../../src/components/dental3d/engine/pose";
import { SheetButton, SheetLink } from "../../src/components/SheetButton";
import { useBusy } from "../../src/hooks/useBusy";
import { useProfileData } from "../../src/hooks/useProfileData";
import { useStableHeaderHeight } from "../../src/hooks/useStableHeaderHeight";
import {
  getProfiles,
  getProfilesSnapshot,
  isOwnProfile,
  setCurrentProfileId,
  subscribeToProfiles,
  updateProfileBirth,
} from "../../src/store/profileStore";
import { loadDataForProfile } from "../../src/store/teethStore";
import { useAppTheme } from "../../src/theme";
import type { AppData, ToothId } from "../../src/types";
import { authErrorMessage } from "../../src/utils/authErrors";
import {
  correctStart,
  milkPlaces,
  nextState,
  openDentition,
  usualTeeth,
} from "../../src/utils/childTeeth";
import { canBePermanent, type Dentition } from "../../src/utils/dentition";
import { firstParam } from "../../src/utils/recordForm";
import { settleOrDefer } from "../../src/utils/settleOrDefer";
import { placeOf } from "../../src/utils/teeth";

const NO_STATUSES = {};

/** Which teeth a child has now: the usual ones for the age, to be corrected. */
export default function TeethScreen() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const headerHeight = useStableHeaderHeight();
  const params = useLocalSearchParams<{ id: string; birthDate?: string }>();
  const id = firstParam(params.id);
  const birthDate = firstParam(params.birthDate);
  const { statusMaps } = useProfileData();
  const { profiles } = useSyncExternalStore(
    subscribeToProfiles,
    getProfilesSnapshot,
  );
  const profile = profiles?.find((p) => p.id === id && isOwnProfile(p));

  const [teeth, setTeeth] = useState<AppData["teeth"] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [touched, setTouched] = useState<Dentition>({});
  const [touchedLocked, setTouchedLocked] = useState(false);
  const [preset, setPreset] = useState<PresetName>("both");
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [openedAt] = useState(() => new Date());
  const [saving, run] = useBusy();

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const [data] = await Promise.all([loadDataForProfile(id), getProfiles()]);
      setTeeth(data.teeth);
    } catch {
      setLoadFailed(true);
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  const saved = profile?.child;
  const child = useMemo(
    () => saved ?? (birthDate ? usualTeeth(birthDate, openedAt) : null),
    [saved, birthDate, openedAt],
  );
  const opened = useMemo(
    () => teeth && child && openDentition(teeth, child),
    [teeth, child],
  );
  const dentition = useMemo(
    () => opened && { ...opened.dentition, ...touched },
    [opened, touched],
  );

  const milkToCome = useMemo(
    () =>
      child && dentition
        ? milkPlaces(
            dentition,
            (place) => !canBePermanent(place, child.birthDate, openedAt),
          )
        : [],
    [child, dentition, openedAt],
  );

  const touch = (toothId: ToothId | null) => {
    if (!toothId || !child || !opened || saving) return;
    const place = placeOf(toothId);
    const isLocked = opened.locked.includes(place);
    setTouchedLocked(isLocked);
    if (isLocked) return;
    setTouched((current) => ({
      ...current,
      [place]: nextState(
        place,
        current[place] ?? opened.dentition[place] ?? "empty",
        child.birthDate,
        openedAt,
      ),
    }));
  };

  const save = () =>
    run(async () => {
      if (!child || !opened || !dentition) return;
      try {
        await settleOrDefer(
          updateProfileBirth(id, correctStart(child, dentition, opened.locked)),
        );
        await setCurrentProfileId(id);
        router.dismissTo("/");
      } catch (e) {
        Alert.alert(
          t("common.error"),
          authErrorMessage(e, t, "profiles.teethError"),
        );
      }
    });

  const rootStyle = [
    styles.root,
    { backgroundColor: colors.bg, paddingTop: headerHeight + 12 },
  ];

  if (!dentition) {
    const unavailable = teeth && !child;
    return (
      <View style={[rootStyle, styles.state]}>
        {loadFailed || unavailable ? (
          <>
            <Text style={[styles.hint, { color: colors.textSecondary }]}>
              {t(unavailable ? "profiles.unavailable" : "chart.loadError")}
            </Text>
            {loadFailed && (
              <SheetLink label={t("chart.retry")} onPress={load} />
            )}
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.accent} />
        )}
      </View>
    );
  }

  return (
    <View style={rootStyle}>
      <Text
        style={[styles.hint, { color: colors.textSecondary }]}
        accessibilityLiveRegion="polite"
      >
        {t(
          touchedLocked
            ? "profiles.teethLocked"
            : birthDate
              ? "profiles.teethUsual"
              : "profiles.teethCorrect",
        )}
      </Text>
      <View
        style={styles.chart}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setArea({ width, height });
        }}
      >
        <DentalChart
          maxWidth={area.width}
          maxHeight={area.height}
          teethStatuses={NO_STATUSES}
          statusLabels={statusMaps.labels}
          statusColors={statusMaps.borderColors}
          selectedTooth={null}
          onSelectTooth={touch}
          dentition={dentition}
          milkToCome={milkToCome}
          touchHint={t("profiles.teethTouchHint")}
          preset={preset}
          onChangePreset={setPreset}
        />
      </View>
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: insets.bottom + 12, borderTopColor: colors.border },
        ]}
      >
        <SheetButton label={t("common.done")} busy={saving} onPress={save} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  state: { alignItems: "center", justifyContent: "center" },
  hint: {
    fontSize: 15,
    lineHeight: 21,
    // Both lines are always there, so that the chart keeps its size.
    minHeight: 42,
    textAlign: "center",
    paddingHorizontal: 24,
  },
  chart: { flex: 1, marginVertical: 8 },
  bottomBar: {
    paddingTop: 12,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
