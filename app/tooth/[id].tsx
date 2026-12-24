import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Alert,
  Platform,
  ActivityIndicator,
} from "react-native";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useStableHeaderHeight } from "../../src/hooks/useStableHeaderHeight";
import { useProfileData } from "../../src/hooks/useProfileData";
import { useAppTheme } from "../../src/theme";
import { useAuth } from "../../src/AuthProvider";
import { StatusPickerModal } from "../../src/components/StatusPickerModal";
import {
  setToothStatus,
  deleteToothEvent,
  updateToothEvent,
} from "../../src/store/teethStore";
import {
  firstParam,
  isSameDay,
  parseDate,
  toPastISO,
} from "../../src/utils/recordForm";
import { saveInBackground } from "../../src/utils/saveInBackground";
import { ALL_TOOTH_IDS, getCurrentStatus } from "../../src/types";
import type { ToothEvent, ToothStatus } from "../../src/types";

const FALLBACK_COLOR = "#999999";

/** A quick status change, as opposed to a record that may also carry a status. */
function isStatusOnly(event: ToothEvent): boolean {
  return !!event.statusAfter && !event.category && !event.title && !event.notes;
}

export default function ToothDetailScreen() {
  const { t } = useTranslation();
  const toothId = firstParam(useLocalSearchParams<{ id: string }>().id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const headerHeight = useStableHeaderHeight();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { data, role, canEdit, statusMaps, toothCategoryMaps, error, reload } =
    useProfileData();

  const [pickerVisible, setPickerVisible] = useState(false);
  const [statusEditEvent, setStatusEditEvent] = useState<ToothEvent | null>(
    null,
  );
  const [dateEditEvent, setDateEditEvent] = useState<ToothEvent | null>(null);

  const record = data?.teeth[toothId];
  const events = useMemo(
    () =>
      (record?.events ?? [])
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date)),
    [record],
  );

  if (!ALL_TOOTH_IDS.includes(toothId)) {
    return (
      <>
        <Stack.Screen options={{ title: t("common.tooth") }} />
        <View style={[styles.centered, { backgroundColor: colors.bg }]}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {t("tooth.notFound")}
          </Text>
          <Pressable
            style={[styles.emptyCta, { backgroundColor: colors.accent }]}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
            }
            accessibilityRole="button"
          >
            <Text style={[styles.emptyCtaText, { color: colors.onAccent }]}>
              {t("common.back")}
            </Text>
          </Pressable>
        </View>
      </>
    );
  }

  const statusLabel = (status: ToothStatus) =>
    statusMaps.labels[status] ?? t("statuses.deletedStatus");
  const categoryLabel = (category: string) =>
    toothCategoryMaps.labels[category] ?? t("statuses.deletedCategory");

  const currentStatus = getCurrentStatus(record);
  const currentStatusLabel = currentStatus
    ? statusLabel(currentStatus)
    : t("tooth.noStatus");
  const currentStatusColor =
    (currentStatus && statusMaps.borderColors[currentStatus]) || FALLBACK_COLOR;

  const handleStatusChange = (status: ToothStatus) => {
    setPickerVisible(false);
    if (status === currentStatus) return;
    saveInBackground(
      setToothStatus(toothId, status, user?.uid ?? "", user?.email ?? ""),
    );
  };

  const handleUpdateEventStatus = (status: ToothStatus) => {
    const event = statusEditEvent;
    setStatusEditEvent(null);
    if (!event || status === event.statusAfter) return;
    saveInBackground(
      updateToothEvent(toothId, event.id, { statusAfter: status }),
    );
  };

  const handleUpdateEventDate = (event: ToothEvent, date: Date) => {
    if (isSameDay(date, parseDate(event.date))) return;
    saveInBackground(
      updateToothEvent(toothId, event.id, { date: toPastISO(date) }),
    );
  };

  const handleDeleteEvent = (event: ToothEvent) => {
    const label = event.category
      ? categoryLabel(event.category)
      : event.statusAfter
        ? statusLabel(event.statusAfter)
        : (event.title ?? "");
    Alert.alert(t("tooth.deleteStatus"), label, [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: () => saveInBackground(deleteToothEvent(toothId, event.id)),
      },
    ]);
  };

  const openAdd = () => router.push(`/add-record?toothId=${toothId}`);
  const openEdit = (event: ToothEvent) =>
    router.push(`/edit-record?toothId=${toothId}&changeId=${event.id}`);

  return (
    <>
      <Stack.Screen options={{ title: t("tooth.title", { id: toothId }) }} />
      <View style={[styles.safe, { backgroundColor: colors.bg }]}>
        <ScrollView
          style={styles.container}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: headerHeight + 12,
              // Keeps the last row clear of the floating button.
              paddingBottom: insets.bottom + 96,
            },
          ]}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
        >
          <Text style={[styles.toothName, { color: colors.textSecondary }]}>
            {`${t(`toothNames.${toothId[1]}`)} · ${t(`quadrantLabels.${toothId[0]}`)}`}
          </Text>

          {!data ? (
            <View style={styles.loading}>
              {error ? (
                <>
                  <Text style={[styles.emptyHint, { color: colors.text }]}>
                    {t("chart.loadError")}
                  </Text>
                  <Pressable
                    onPress={() => reload().catch(() => {})}
                    hitSlop={12}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[styles.emptyCtaText, { color: colors.accent }]}
                    >
                      {t("chart.retry")}
                    </Text>
                  </Pressable>
                </>
              ) : (
                <ActivityIndicator color={colors.accent} />
              )}
            </View>
          ) : (
            <View
              style={[
                styles.statusCard,
                { backgroundColor: colors.card, shadowColor: colors.shadow },
              ]}
            >
              {/* Поточний статус */}
              <Text
                style={[styles.sectionLabel, { color: colors.textTertiary }]}
              >
                {t("tooth.currentStatus")}
              </Text>
              <Pressable
                style={[
                  styles.statusTrigger,
                  { backgroundColor: colors.inputBg },
                ]}
                onPress={() => setPickerVisible(true)}
                disabled={!canEdit}
                accessibilityRole={canEdit ? "button" : "text"}
                accessibilityLabel={`${t("tooth.currentStatus")}: ${currentStatusLabel}`}
                accessibilityHint={
                  canEdit ? t("chart.changeStatus") : undefined
                }
              >
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: currentStatusColor },
                  ]}
                />
                <Text
                  style={[styles.statusTriggerText, { color: colors.text }]}
                >
                  {currentStatusLabel}
                </Text>
                {canEdit && (
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.chevron}
                  />
                )}
              </Pressable>

              <View
                style={[styles.divider, { backgroundColor: colors.border }]}
              />

              {/* Таймлайн */}
              {events.length > 0 ? (
                <>
                  <Text
                    style={[
                      styles.sectionLabel,
                      { color: colors.textTertiary },
                    ]}
                  >
                    {t("tooth.changesHistory")}
                  </Text>
                  {events.map((event, index) => (
                    <EventRow
                      key={event.id}
                      event={event}
                      isLast={index === events.length - 1}
                      canEdit={canEdit}
                      canDelete={
                        role === "owner" ||
                        // Older records have no stored author
                        (canEdit &&
                          (!event.changedBy || event.changedBy === user?.uid))
                      }
                      author={
                        event.changedByEmail !== user?.email
                          ? event.changedByEmail
                          : undefined
                      }
                      status={
                        event.statusAfter
                          ? {
                              label: statusLabel(event.statusAfter),
                              color:
                                statusMaps.borderColors[event.statusAfter] ??
                                FALLBACK_COLOR,
                            }
                          : undefined
                      }
                      category={
                        event.category
                          ? {
                              label: categoryLabel(event.category),
                              color:
                                toothCategoryMaps.borderColors[
                                  event.category
                                ] ?? FALLBACK_COLOR,
                            }
                          : undefined
                      }
                      onOpen={() => openEdit(event)}
                      onEditStatus={() => setStatusEditEvent(event)}
                      onPickDate={() => setDateEditEvent(event)}
                      onChangeDate={(date) =>
                        handleUpdateEventDate(event, date)
                      }
                      onDelete={() => handleDeleteEvent(event)}
                    />
                  ))}
                </>
              ) : (
                <View
                  style={[
                    styles.emptyState,
                    { backgroundColor: colors.inputBg },
                  ]}
                >
                  <Ionicons
                    name="document-text-outline"
                    size={36}
                    color={colors.textTertiary}
                  />
                  <Text style={[styles.emptyTitle, { color: colors.text }]}>
                    {t("tooth.noRecords")}
                  </Text>
                  {canEdit && (
                    <>
                      <Text
                        style={[
                          styles.emptyHint,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {t("tooth.noRecordsHint")}
                      </Text>
                      <Pressable
                        style={[
                          styles.emptyCta,
                          { backgroundColor: colors.accent },
                        ]}
                        onPress={openAdd}
                        accessibilityRole="button"
                      >
                        <Ionicons
                          name="add"
                          size={20}
                          color={colors.onAccent}
                        />
                        <Text
                          style={[
                            styles.emptyCtaText,
                            { color: colors.onAccent },
                          ]}
                        >
                          {t("tooth.addRecord")}
                        </Text>
                      </Pressable>
                    </>
                  )}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </View>

      <StatusPickerModal
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        title={t("tooth.pickStatus")}
        selected={currentStatus}
        maps={statusMaps}
        onSelect={handleStatusChange}
        onManage={() => {
          router.push("/statuses");
          setPickerVisible(false);
        }}
        manageLabel={t("tooth.manageStatuses")}
        showEmpty={false}
      />
      <StatusPickerModal
        visible={statusEditEvent !== null}
        onClose={() => setStatusEditEvent(null)}
        title={t("tooth.pickStatus")}
        selected={statusEditEvent?.statusAfter}
        maps={statusMaps}
        onSelect={handleUpdateEventStatus}
        onManage={() => {
          router.push("/statuses");
          setStatusEditEvent(null);
        }}
        manageLabel={t("tooth.manageStatuses")}
        showEmpty={false}
      />

      {/* The empty state has its own button. */}
      {canEdit && events.length > 0 && (
        <Pressable
          style={({ pressed }) => [
            styles.fab,
            {
              bottom: insets.bottom + 16,
              backgroundColor: colors.accent,
              shadowColor: colors.shadow,
            },
            pressed && styles.fabPressed,
          ]}
          onPress={openAdd}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={24} color={colors.onAccent} />
          <Text style={[styles.fabText, { color: colors.onAccent }]}>
            {t("tooth.addRecord")}
          </Text>
        </Pressable>
      )}

      {dateEditEvent !== null && (
        <DateTimePicker
          value={parseDate(dateEditEvent.date)}
          mode="date"
          display="default"
          maximumDate={new Date()}
          onChange={(e: DateTimePickerEvent, date?: Date) => {
            setDateEditEvent(null);
            // Android also reports a date when the dialog is dismissed.
            if (e.type === "set" && date) {
              handleUpdateEventDate(dateEditEvent, date);
            }
          }}
        />
      )}
    </>
  );
}

type BadgeInfo = { label: string; color: string };

function Badge({ label, color }: BadgeInfo) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.eventStatusBadge, { backgroundColor: color + "25" }]}>
      <View style={[styles.eventStatusBadgeDot, { backgroundColor: color }]} />
      <Text style={[styles.eventStatusBadgeText, { color: colors.text }]}>
        {label}
      </Text>
    </View>
  );
}

function EventRow({
  event,
  isLast,
  canEdit,
  canDelete,
  author,
  status,
  category,
  onOpen,
  onEditStatus,
  onPickDate,
  onChangeDate,
  onDelete,
}: {
  event: ToothEvent;
  isLast: boolean;
  canEdit: boolean;
  canDelete: boolean;
  /** Shown when somebody else made the entry. */
  author?: string;
  status?: BadgeInfo;
  category?: BadgeInfo;
  onOpen: () => void;
  onEditStatus: () => void;
  onPickDate: () => void;
  onChangeDate: (date: Date) => void;
  onDelete: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const statusOnly = isStatusOnly(event);
  const date = parseDate(event.date);
  const dateLabel = date.toLocaleDateString(i18n.language, {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  });

  return (
    <View style={styles.eventRow}>
      {/* Лівий стовпець: іконка або точка */}
      <View style={styles.eventIconCol}>
        {statusOnly ? (
          <View
            style={[
              styles.eventStatusDot,
              {
                backgroundColor: status?.color ?? FALLBACK_COLOR,
                borderColor: colors.card,
              },
            ]}
          />
        ) : (
          <View
            style={[
              styles.eventRecordIcon,
              { backgroundColor: colors.inputBg },
            ]}
          >
            <Ionicons
              name="document-text-outline"
              size={13}
              color={colors.textTertiary}
            />
          </View>
        )}
        {!isLast && (
          <View
            style={[styles.eventLine, { backgroundColor: colors.border }]}
          />
        )}
      </View>

      {/* Правий стовпець: вміст */}
      <View style={styles.eventContent}>
        <View style={styles.eventTopRow}>
          <Pressable
            onPress={statusOnly ? onEditStatus : onOpen}
            // A viewer can still open a record to read its full notes.
            disabled={statusOnly && !canEdit}
            accessibilityRole={statusOnly && !canEdit ? "text" : "button"}
            style={({ pressed }) => [
              styles.eventTitleBlock,
              pressed && { opacity: 0.6 },
            ]}
          >
            {statusOnly && (
              <Text
                style={[styles.eventStatusMeta, { color: colors.textTertiary }]}
              >
                {t("tooth.statusChanged")}
              </Text>
            )}
            {category && <Badge {...category} />}
            {/* Older records have a title instead of a category. */}
            {!category && !statusOnly && (
              <Text style={[styles.eventTitle, { color: colors.text }]}>
                {event.title || t("common.details")}
              </Text>
            )}
            {status && <Badge {...status} />}
            {event.notes ? (
              <Text
                style={[styles.eventNotes, { color: colors.textSecondary }]}
                numberOfLines={2}
              >
                {event.notes}
              </Text>
            ) : null}
          </Pressable>

          {/* Дата + видалення */}
          <View style={styles.eventActions}>
            {canEdit && Platform.OS === "ios" ? (
              <DateTimePicker
                value={date}
                mode="date"
                display="compact"
                maximumDate={new Date()}
                onChange={(_: DateTimePickerEvent, d?: Date) => {
                  if (d) onChangeDate(d);
                }}
                locale={i18n.language}
                accentColor={colors.accent}
                textColor={colors.text}
                themeVariant={colors.isDark ? "dark" : "light"}
              />
            ) : (
              <Pressable
                onPress={onPickDate}
                disabled={!canEdit}
                hitSlop={10}
                accessibilityRole={canEdit ? "button" : "text"}
                accessibilityLabel={dateLabel}
                accessibilityHint={canEdit ? t("record.changeDate") : undefined}
              >
                <Text
                  style={[styles.eventDate, { color: colors.textTertiary }]}
                >
                  {dateLabel}
                </Text>
              </Pressable>
            )}
            {canDelete && (
              <Pressable
                onPress={onDelete}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={t("common.delete")}
              >
                <Ionicons
                  name="trash-outline"
                  size={18}
                  color={colors.destructive}
                />
              </Pressable>
            )}
          </View>
        </View>

        {/* Email автора (для спільних профілів) */}
        {author ? (
          <Text
            style={[styles.eventAuthor, { color: colors.textTertiary }]}
            numberOfLines={1}
          >
            {author}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 16 },
  fab: {
    position: "absolute",
    right: 20,
    height: 52,
    paddingLeft: 14,
    paddingRight: 20,
    borderRadius: 26,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  fabPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.95 }],
  },
  fabText: {
    fontSize: 16,
    fontWeight: "600",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  toothName: {
    fontSize: 14,
    marginBottom: 12,
    marginHorizontal: 4,
  },
  loading: {
    paddingVertical: 48,
    alignItems: "center",
    gap: 12,
  },
  statusCard: {
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  statusTrigger: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  statusTriggerText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 16,
  },
  // Timeline
  eventRow: {
    flexDirection: "row",
    gap: 12,
    paddingBottom: 4,
  },
  eventIconCol: {
    width: 24,
    alignItems: "center",
    paddingTop: 2,
  },
  eventStatusDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },
  eventRecordIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  eventLine: {
    width: 1.5,
    flex: 1,
    marginTop: 4,
    marginBottom: 0,
    minHeight: 16,
  },
  eventContent: {
    flex: 1,
    paddingBottom: 14,
  },
  eventTopRow: {
    flexDirection: "row",
    gap: 8,
  },
  eventTitleBlock: {
    flex: 1,
    gap: 5,
  },
  eventStatusMeta: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 20,
  },
  eventStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  eventStatusBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  eventStatusBadgeText: {
    fontSize: 14,
    fontWeight: "600",
  },
  eventActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  eventDate: {
    fontSize: 12,
  },
  eventNotes: {
    fontSize: 13,
    lineHeight: 18,
  },
  eventAuthor: {
    fontSize: 11,
    marginTop: 3,
  },
  emptyState: {
    borderRadius: 16,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 8,
  },
  emptyHint: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  emptyCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 16,
    paddingVertical: 11,
    paddingHorizontal: 20,
    borderRadius: 16,
  },
  emptyCtaText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
