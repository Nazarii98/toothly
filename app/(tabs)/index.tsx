import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  Alert,
  BackHandler,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { cardSurface, useAppTheme, rounded } from "../../src/theme";
import { useAuth } from "../../src/AuthProvider";
import { DentalChart } from "../../src/components/DentalChart";
import { ChartTopBar } from "../../src/components/ChartTopBar";
import {
  AddProfileSheets,
  type AddProfileHandle,
} from "../../src/components/profiles/AddProfileSheets";
import { ChartHint, useChartHintHeight } from "../../src/components/ChartHint";
import { LazyDentalChart3D } from "../../src/components/LazyDentalChart3D";
import {
  ChartHistoryPanel,
  useHistoryPanelHeight,
} from "../../src/components/ChartHistoryPanel";
import {
  buildChartHistory,
  findDayIndex,
  getDayChanges,
  getStatusesAt,
} from "../../src/chartHistory";
import { ToothCard } from "../../src/components/ToothCard";
import { jawOf } from "../../src/components/chart2d/geometry";
import type { PresetName } from "../../src/components/dental3d/engine/pose";
import { TAB_HEADER_BAR_HEIGHT } from "../../src/components/TabHeader";
import { useTabBarInset } from "../../src/hooks/useTabBarClearance";
import { useWarm3D } from "../../src/hooks/useWarm3D";
import { useChartPreferences } from "../../src/hooks/useChartPreferences";
import { useProfileData } from "../../src/hooks/useProfileData";
import { useStatusUndo } from "../../src/hooks/useStatusUndo";
import { setCurrentProfileId } from "../../src/store/profileStore";
import { authErrorMessage } from "../../src/utils/authErrors";
import { formatLongDate } from "../../src/utils/recordForm";
import type { ToothId, ToothStatus } from "../../src/types";
import { milkPlaces, toothIn } from "../../src/utils/childTeeth";
import { dentitionAt, toothToCome } from "../../src/utils/dentition";
import {
  isMilkTooth,
  milkToothOf,
  placeOf,
  type PlaceId,
} from "../../src/utils/teeth";

const MIN_CHART_HEIGHT = 360;
/** On a small phone, so that the tooth card fits without scrolling. */
const MIN_CHART_HEIGHT_SMALL = 280;
/** The header above has some space of its own. */
const CONTENT_TOP = 1;
/** Longer than iOS takes to add the tab bar to the insets after the start. */
const INSETS_SETTLE_MS = 120;
const SLOT_MARGIN = 8;
const SIDE_PANEL_MIN_WIDTH = 700;

const HIDDEN_FROM_SCREEN_READERS = {
  accessibilityElementsHidden: true,
  importantForAccessibility: "no-hide-descendants",
} as const;

export default function ChartScreen() {
  const addProfile = useRef<AddProfileHandle>(null);
  return (
    <>
      {/* Measured inside the tab, so the insets include the native tab bar.
          The sheets cover the whole screen and need its own insets. */}
      <SafeAreaProvider>
        <ChartContent onAddProfile={() => addProfile.current?.open()} />
      </SafeAreaProvider>
      <AddProfileSheets ref={addProfile} />
    </>
  );
}

function ChartContent({ onAddProfile }: { onAddProfile: () => void }) {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const { user } = useAuth();
  const {
    data,
    canEdit,
    profiles,
    profileId,
    profileName,
    child,
    statusMaps,
    error,
    reload,
  } = useProfileData();

  // Both are tied to their profile, so that another one never flashes with
  // them before the reset below.
  const [selection, setSelection] = useState<{
    profileId: string | null;
    place: PlaceId;
  } | null>(null);
  // Day being viewed in history mode.
  const [viewed, setViewed] = useState<{
    profileId: string | null;
    day: number;
  } | null>(null);
  const {
    view: preferredView,
    changeView,
    leaveBroken3D,
    showHint,
    dismissHint,
  } = useChartPreferences();
  // There are no milk teeth in 3D; the choice is kept for other profiles.
  const isChild = !!child;
  const view = isChild ? "2d" : preferredView;
  const { warm, drop3D, proven3D } = useWarm3D(isChild ? null : view);
  const [shown3D, setShown3D] = useState(false);
  useEffect(() => {
    if (!isChild || !warm) return;
    drop3D();
    setShown3D(false);
  }, [isChild, warm, drop3D]);
  /** The same in 2D and 3D, so that switching shows the same teeth. */
  const [preset, setPreset] = useState<PresetName>("both");
  const handle3DError = () => {
    drop3D();
    if (view === "3d") leaveBroken3D();
  };
  // Scrolling would take vertical drags away from the 3D model.
  const [turning3D, setTurning3D] = useState(false);
  useEffect(() => setTurning3D(false), [view]);
  const [scrollHeight, setScrollHeight] = useState(0);
  const [chartArea, setChartArea] = useState({ width: 0, height: 0 });
  const panelHeight = useHistoryPanelHeight();
  const bottomInset = useTabBarInset();
  // The first insets come without the native tab bar; showing the chart then
  // would make it shrink a moment later.
  const [insetsSettled, setInsetsSettled] = useState(false);

  useEffect(() => {
    if (insetsSettled) return;
    const timer = setTimeout(() => setInsetsSettled(true), INSETS_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [insetsSettled, insets.top, bottomInset]);

  useEffect(() => {
    setViewed(null);
    setSelection(null);
  }, [profileId]);

  const teeth = data?.teeth;
  const history = useMemo(() => buildChartHistory(teeth ?? {}), [teeth]);
  const { days } = history;

  // With a single day left there is no history to browse.
  const dayIndex =
    viewed && viewed.profileId === profileId && days.length > 1
      ? findDayIndex(days, viewed.day)
      : null;
  const viewedDay = dayIndex === null ? null : days[dayIndex];
  const isPast = viewedDay !== null;

  const currentStatuses = useMemo(
    () => getStatusesAt(history, null),
    [history],
  );
  const displayStatuses = useMemo(
    () =>
      viewedDay === null ? currentStatuses : getStatusesAt(history, viewedDay),
    [history, viewedDay, currentStatuses],
  );

  const dentition = useMemo(
    () => dentitionAt(teeth ?? {}, child, viewedDay),
    [teeth, child, viewedDay],
  );

  const milkToCome = useMemo(
    () =>
      child && dentition
        ? milkPlaces(
            dentition,
            (place) =>
              toothToCome(place, teeth ?? {}, child, viewedDay) !== place,
          )
        : undefined,
    [teeth, child, dentition, viewedDay],
  );

  // Stable while the day is the same, so its arrows play their nudge once.
  const markedTeeth = useMemo(
    () =>
      viewedDay === null
        ? undefined
        : getDayChanges(history, viewedDay).flatMap((change) => change.teeth),
    [history, viewedDay],
  );

  const hasData = data !== null;
  const selectedPlace =
    hasData &&
    selection?.profileId === profileId &&
    (!dentition || dentition[selection.place])
      ? selection.place
      : null;
  // Follows the place: the tooth in it may fall out or come out meanwhile.
  const standingTooth =
    selectedPlace && dentition
      ? toothIn(dentition, selectedPlace)
      : selectedPlace;
  const isEmptyPlace = selectedPlace !== null && standingTooth === null;
  /** The tooth that is selected; in an empty place the one to come. */
  const cardTooth =
    isEmptyPlace && child
      ? toothToCome(selectedPlace, teeth ?? {}, child, viewedDay)
      : standingTooth;
  const selectTooth = useCallback(
    (toothId: ToothId | null) =>
      setSelection((current) =>
        !hasData || toothId === null || placeOf(toothId) === current?.place
          ? null
          : { profileId, place: placeOf(toothId) },
      ),
    [profileId, hasData],
  );
  const { changeStatus, undoable, undo, forget } = useStatusUndo(
    profileId,
    teeth,
    user,
  );
  useEffect(() => forget, [selectedPlace, forget]);
  // A later undo must not delete what was written into the record elsewhere.
  useFocusEffect(useCallback(() => forget, [forget]));

  const changeDay = (index: number | null) =>
    setViewed(index === null ? null : { profileId, day: days[index] });

  // Android's back button closes the card, then history, and only then the app.
  const isToothOpen = selectedPlace !== null;
  useFocusEffect(
    useCallback(() => {
      if (!isToothOpen && !isPast) return;
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (isToothOpen) setSelection(null);
          else setViewed(null);
          return true;
        },
      );
      return () => subscription.remove();
    }, [isToothOpen, isPast]),
  );

  const selectProfile = (id: string) => {
    if (id === profileId) return;
    setCurrentProfileId(id).catch((e: unknown) =>
      Alert.alert(
        t("common.error"),
        authErrorMessage(e, t, "profiles.switchError"),
      ),
    );
  };

  const handleStatusSelect = (status: ToothStatus) => {
    if (!cardTooth || status === currentStatuses[cardTooth]) return;
    if (!changeStatus(cardTooth, status)) return;
    AccessibilityInfo.announceForAccessibility(
      t("chart.statusSet", { status: statusMaps.labels[status] }),
    );
  };

  const countRecords = (id: ToothId) => teeth?.[id]?.events.length ?? 0;
  // An empty place has the records of the tooth that was there.
  const lostTooth = isEmptyPlace ? milkToothOf(selectedPlace) : null;
  const recordsTooth =
    lostTooth && countRecords(lostTooth) > 0 ? lostTooth : cardTooth;

  const hintHeight = useChartHintHeight();
  // The card floats over whole cards only: the history slot and the hint.
  const toothCardHeight = panelHeight + (showHint ? hintHeight : 0);

  const isWide =
    window.width > window.height && window.width >= SIDE_PANEL_MIN_WIDTH;
  const heightAboveCard =
    scrollHeight -
    CONTENT_TOP -
    SLOT_MARGIN -
    toothCardHeight -
    bottomInset -
    8;
  // The same with and without the card, so that the chart does not jump.
  const minChartHeight =
    isWide || scrollHeight === 0
      ? MIN_CHART_HEIGHT
      : Math.min(
          MIN_CHART_HEIGHT,
          Math.max(MIN_CHART_HEIGHT_SMALL, heightAboveCard),
        );

  // With large text on a small screen the card may still open below the fold.
  const scroller = useRef<ScrollView>(null);
  const scrollOffset = useRef(0);
  const historySlot = useRef<View>(null);
  const visibleHeight = scrollHeight - bottomInset - 8;
  useEffect(() => {
    if (!isToothOpen) return;
    scroller.current
      ?.getNativeScrollRef()
      ?.measureInWindow((_x: number, top: number) => {
        historySlot.current?.measureInWindow((_slotX, y) => {
          const hidden = y - top + toothCardHeight - visibleHeight;
          if (hidden > 1) {
            scroller.current?.scrollTo({ y: scrollOffset.current + hidden });
          }
        });
      });
  }, [isToothOpen, toothCardHeight, visibleHeight]);

  // The arrows of another day must not point at teeth that are out of view.
  useEffect(() => {
    setPreset((current) =>
      (current === "upper" || current === "lower") &&
      markedTeeth?.some((id) => jawOf(placeOf(id)) !== current)
        ? "both"
        : current,
    );
    // Only a new day matters: the jaw may be chosen again afterwards.
  }, [markedTeeth]);

  const chartProps = {
    maxWidth: chartArea.width,
    maxHeight: chartArea.height,
    teethStatuses: displayStatuses,
    statusLabels: statusMaps.labels,
    statusColors: statusMaps.borderColors,
    markedTeeth,
    selectedTooth: cardTooth,
    dentition,
    milkToCome,
    onSelectTooth: selectTooth,
    preset,
    onChangePreset: setPreset,
  };
  // Stays mounted behind the 3D view, but is not drawn again until it shows.
  const hides2D = view === "3d" && shown3D;
  const flatProps = useRef(chartProps);
  if (!hides2D) flatProps.current = chartProps;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.bg,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View style={styles.topBar}>
        <ChartTopBar
          profiles={profiles}
          currentProfileId={profileId}
          profileName={profileName}
          view={isChild ? null : view}
          onSelectProfile={selectProfile}
          onOpenProfile={() => {
            if (profileId) router.push(`/profile/${profileId}`);
          }}
          onAddProfile={onAddProfile}
          onChangeView={changeView}
        />
      </View>

      {/* The hint takes space, so the chart is laid out once that is known. */}
      {showHint !== null && (
        <ScrollView
          ref={scroller}
          onLayout={(e) => setScrollHeight(e.nativeEvent.layout.height)}
          scrollEventThrottle={32}
          onScroll={(e) => {
            scrollOffset.current = e.nativeEvent.contentOffset.y;
          }}
          style={[styles.scroll, !insetsSettled && styles.hidden]}
          scrollEnabled={!turning3D}
          contentContainerStyle={[
            styles.content,
            isWide && styles.contentWide,
            { paddingBottom: bottomInset + 8 },
          ]}
          contentInsetAdjustmentBehavior="never"
          alwaysBounceVertical={false}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[styles.chartArea, { minHeight: minChartHeight }]}
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout;
              setChartArea((prev) =>
                prev.width === width && prev.height === height
                  ? prev
                  : { width, height },
              );
            }}
          >
            {/* Out of the flow, so the chart never stretches the area it is
              measured from. */}
            <Pressable
              style={styles.chartCenter}
              onPress={() => selectTooth(null)}
              accessible={false}
            >
              {/* Also stands in for the 3D view until that has started. */}
              <View
                style={hides2D && styles.hidden}
                pointerEvents={hides2D ? "none" : "auto"}
                {...(hides2D && HIDDEN_FROM_SCREEN_READERS)}
              >
                <DentalChart {...flatProps.current} hidden={hides2D} />
              </View>
              {warm && !isChild && chartArea.width > 0 && (
                <View
                  style={styles.chartCenter}
                  pointerEvents={shown3D ? "box-none" : "none"}
                >
                  <LazyDentalChart3D
                    {...chartProps}
                    active={view === "3d"}
                    onShownChange={setShown3D}
                    onReady={proven3D}
                    onError={handle3DError}
                    onInteractionChange={setTurning3D}
                  />
                </View>
              )}
            </Pressable>
          </View>

          <View style={isWide ? styles.sidePanel : undefined}>
            <View>
              {/* Everything below the chart keeps its height whatever the profile
              contains, otherwise the chart would resize as data arrives. */}
              <View
                ref={historySlot}
                style={[
                  styles.historySlot,
                  { height: panelHeight },
                  isToothOpen && styles.hidden,
                ]}
                {...(isToothOpen && HIDDEN_FROM_SCREEN_READERS)}
              >
                {error && !data && (
                  <View style={[styles.errorCard, cardSurface(colors)]}>
                    <Text style={[styles.errorText, { color: colors.text }]}>
                      {t("chart.loadError")}
                    </Text>
                    <Pressable
                      onPress={() => reload().catch(() => {})}
                      hitSlop={12}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[styles.actionText, { color: colors.accent }]}
                      >
                        {t("chart.retry")}
                      </Text>
                    </Pressable>
                  </View>
                )}

                {days.length > 0 && (
                  <ChartHistoryPanel
                    history={history}
                    statusLabels={statusMaps.labels}
                    statusColors={statusMaps.borderColors}
                    dayIndex={dayIndex}
                    onChangeDay={changeDay}
                  />
                )}

                {data && days.length === 0 && (
                  <Text
                    style={[styles.noHistory, { color: colors.textSecondary }]}
                  >
                    {t("chart.noHistory")}
                  </Text>
                )}
              </View>

              {showHint && (
                <View
                  style={(!data || isToothOpen) && styles.hidden}
                  {...(isToothOpen && HIDDEN_FROM_SCREEN_READERS)}
                >
                  <ChartHint
                    text={t(
                      canEdit && !isPast ? "chart.hint" : "chart.hintViewer",
                    )}
                    onDismiss={dismissHint}
                  />
                </View>
              )}

              {cardTooth !== null && recordsTooth !== null && (
                <View style={styles.toothCard}>
                  <ToothCard
                    toothId={cardTooth}
                    recordsToothId={recordsTooth}
                    isEmptyPlace={isEmptyPlace}
                    canFallOut={isChild && isMilkTooth(cardTooth)}
                    height={toothCardHeight}
                    status={displayStatuses[cardTooth]}
                    statusMaps={statusMaps}
                    recordCount={countRecords(recordsTooth)}
                    pastDate={
                      viewedDay === null
                        ? null
                        : formatLongDate(new Date(viewedDay), i18n.language, t)
                    }
                    canEdit={canEdit}
                    canUndo={
                      canEdit &&
                      !isPast &&
                      undoable !== null &&
                      placeOf(undoable.toothId) === selectedPlace
                    }
                    addsNote={undoable?.toothId === cardTooth}
                    onChangeStatus={handleStatusSelect}
                    onUndo={undo}
                    onOpenRecords={() => router.push(`/tooth/${recordsTooth}`)}
                    onAddRecord={() =>
                      router.push(
                        undoable?.toothId === cardTooth
                          ? `/edit-record?toothId=${cardTooth}&changeId=${undoable.eventId}`
                          : `/add-record?toothId=${cardTooth}`,
                      )
                    }
                    onClose={() => setSelection(null)}
                  />
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  // The buttons' shadows fall on the chart; the opaque 3D view would cut them.
  topBar: {
    zIndex: 1,
    height: TAB_HEADER_BAR_HEIGHT,
    justifyContent: "center",
  },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingTop: CONTENT_TOP },
  contentWide: { flexDirection: "row" },
  chartArea: { flex: 1 },
  chartCenter: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  sidePanel: {
    width: 320,
    justifyContent: "center",
  },
  historySlot: {
    marginTop: SLOT_MARGIN,
    justifyContent: "center",
  },
  // Over the slot below the chart, never over the teeth.
  toothCard: {
    position: "absolute",
    top: SLOT_MARGIN,
    left: 0,
    right: 0,
  },
  noHistory: {
    fontSize: 13,
    textAlign: "center",
    paddingHorizontal: 16,
  },
  hidden: {
    opacity: 0,
  },
  actionText: {
    fontSize: 14,
    fontWeight: "700",
  },
  errorCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 16,
    padding: 14,
    ...rounded(14),
  },
  errorText: {
    flex: 1,
    fontSize: 14,
  },
});
