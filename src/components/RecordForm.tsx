import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { cardSurface, useAppTheme, rounded } from "../theme";
import { formatLongDate } from "../utils/recordForm";

/**
 * On iOS the library that shows the sheet takes its header for lower than it is
 * (54 instead of 70 on iOS 27), so the end of the form is cut by the difference.
 */
const KEYBOARD_GAP = Platform.OS === "ios" ? 28 : 12;

function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    // Android reports only the end of the movement.
    const when = Platform.OS === "ios" ? "Will" : "Did";
    const subscriptions = [
      Keyboard.addListener(`keyboard${when}Show`, () => setShown(true)),
      Keyboard.addListener(`keyboard${when}Hide`, () => setShown(false)),
    ];
    return () => subscriptions.forEach((s) => s.remove());
  }, []);
  return shown;
}

/**
 * Scrollable form body with a pinned Save button, which stays above the
 * keyboard. Text fields belong at the end of the form: that is the part kept in
 * view while typing.
 */
export function RecordFormLayout({
  children,
  notice,
  canSave,
  blockedReason,
  onSave,
}: {
  children: React.ReactNode;
  notice?: string;
  canSave: boolean;
  /** What is still missing; Save stays visible but cannot be pressed. */
  blockedReason?: string;
  onSave: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const keyboardShown = useKeyboardShown();
  const scroll = useRef<ScrollView>(null);
  const [height, setHeight] = useState(window.height);

  const showFocusedField = () => {
    if (TextInput.State.currentlyFocusedInput()) scroll.current?.scrollToEnd();
  };

  // The place left above the keyboard is final only when it has stopped.
  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", showFocusedField);
    return () => shown.remove();
  }, []);

  const body = (
    <>
      <ScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onLayout={showFocusedField}
        onContentSizeChange={showFocusedField}
        onFocus={showFocusedField}
      >
        {notice ? (
          <View
            style={[styles.notice, { backgroundColor: colors.accentBg }]}
            accessibilityLiveRegion="polite"
          >
            <Ionicons
              name="information-circle-outline"
              size={20}
              color={colors.accent}
            />
            <Text style={[styles.noticeText, { color: colors.text }]}>
              {notice}
            </Text>
          </View>
        ) : null}
        {children}
      </ScrollView>
      {canSave && (
        <View
          style={[
            styles.bottomBar,
            {
              borderTopColor: colors.border,
              paddingBottom: keyboardShown ? KEYBOARD_GAP : insets.bottom + 8,
            },
          ]}
        >
          {blockedReason ? (
            <Text
              style={[styles.blockedReason, { color: colors.textSecondary }]}
            >
              {blockedReason}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityHint={blockedReason}
            accessibilityState={{ disabled: !!blockedReason }}
            disabled={!!blockedReason}
            style={({ pressed }) => [
              styles.saveBtn,
              blockedReason
                ? { backgroundColor: colors.statusOptionBg }
                : [
                    styles.saveBtnRaised,
                    {
                      backgroundColor: colors.accent,
                      shadowColor: colors.shadow,
                    },
                  ],
              pressed && styles.saveBtnPressed,
            ]}
            onPress={onSave}
          >
            <Text
              style={[
                styles.saveBtnText,
                {
                  color: blockedReason ? colors.textTertiary : colors.onAccent,
                },
              ]}
            >
              {t("common.save")}
            </Text>
          </Pressable>
        </View>
      )}
    </>
  );

  return (
    <View
      style={[styles.root, { backgroundColor: colors.bg }]}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior="padding"
        // On Android some of the padding would stay after the keyboard is gone.
        enabled={Platform.OS === "ios" || keyboardShown}
        // The header and, on iOS, the gap above the sheet.
        keyboardVerticalOffset={window.height - height}
      >
        {body}
      </KeyboardAvoidingView>
    </View>
  );
}

export function FormCard({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.card, cardSurface(colors)]}>
      {title ? (
        <Text style={[styles.cardTitle, { color: colors.textSecondary }]}>
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

/** What the record belongs to. Without `onPress` it is shown as fixed. */
export function TargetCard({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress?: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      style={[styles.card, styles.cardRow, cardSurface(colors)]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={`${label}: ${value}`}
    >
      <View style={[styles.cardRowIcon, { backgroundColor: colors.accentBg }]}>
        <Ionicons
          name={onPress ? "medical-outline" : "lock-closed"}
          size={18}
          color={colors.accent}
        />
      </View>
      <View style={styles.cardRowBody}>
        <Text style={[styles.cardRowLabel, { color: colors.textTertiary }]}>
          {label}
        </Text>
        <Text
          style={[styles.cardRowValue, { color: colors.text }]}
          numberOfLines={2}
        >
          {value}
        </Text>
      </View>
      {onPress && (
        <Ionicons name="chevron-forward" size={22} color={colors.chevron} />
      )}
    </Pressable>
  );
}

export function PickerField({
  label,
  value,
  disabled = false,
  onPress,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.pickerField,
        { backgroundColor: colors.inputBg },
        pressed && { opacity: 0.7 },
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityState={{ disabled }}
    >
      <Text style={[styles.pickerText, { color: colors.text }]}>{value}</Text>
      {!disabled && (
        <Ionicons name="chevron-forward" size={18} color={colors.chevron} />
      )}
    </Pressable>
  );
}

/** First row of the card with the text fields. */
export function DateRow({
  label,
  date,
  disabled = false,
  onChange,
}: {
  label: string;
  date: Date;
  disabled?: boolean;
  onChange: (date: Date) => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  // Kept stable: a new object on every render re-triggers the Android dialog.
  // An already stored future date stays valid instead of being silently clamped.
  const [maximumDate] = useState(
    () => new Date(Math.max(Date.now(), date.getTime())),
  );

  const handleChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setOpen(false);
    if (event.type === "set" && selected) onChange(selected);
  };

  const text = formatLongDate(date, i18n.language, t);

  return (
    <View style={styles.dateRow}>
      <Text style={[styles.dateLabel, { color: colors.text }]}>{label}</Text>
      {disabled ? (
        <Text style={[styles.cardRowValue, { color: colors.text }]}>
          {text}
        </Text>
      ) : Platform.OS === "ios" ? (
        <DateTimePicker
          value={date}
          mode="date"
          display="compact"
          maximumDate={maximumDate}
          onChange={handleChange}
          locale={i18n.language}
          accentColor={colors.accent}
          textColor={colors.text}
          themeVariant={colors.isDark ? "dark" : "light"}
          style={styles.datePicker}
        />
      ) : (
        <>
          <Pressable
            onPress={() => setOpen(true)}
            style={styles.dateBtn}
            accessibilityRole="button"
            accessibilityLabel={`${t("record.changeDate")}: ${text}`}
          >
            <Text style={[styles.cardRowValue, { color: colors.text }]}>
              {text}
            </Text>
          </Pressable>
          {open && (
            <DateTimePicker
              value={date}
              mode="date"
              display="default"
              maximumDate={maximumDate}
              onChange={handleChange}
            />
          )}
        </>
      )}
    </View>
  );
}

/** For the header of a form: out of the way, so it is not pressed by accident. */
export function DeleteButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.6 }]}
      onPress={onPress}
    >
      <Ionicons name="trash-outline" size={21} color={colors.destructive} />
    </Pressable>
  );
}

/** Shown while the edited entry is loading, failed to load, or does not exist. */
export function RecordPlaceholder({
  loading,
  error,
  onRetry,
}: {
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  return (
    <View style={[styles.placeholder, { backgroundColor: colors.bg }]}>
      {loading ? (
        <ActivityIndicator size="large" color={colors.accent} />
      ) : (
        <>
          <Ionicons
            name={error ? "cloud-offline-outline" : "document-text-outline"}
            size={40}
            color={colors.textTertiary}
          />
          <Text style={[styles.placeholderTitle, { color: colors.text }]}>
            {error ? t("record.loadError") : t("record.notFoundTitle")}
          </Text>
          {error ? (
            <Pressable
              onPress={onRetry}
              accessibilityRole="button"
              style={[styles.retryBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={[styles.retryText, { color: colors.onAccent }]}>
                {t("record.retry")}
              </Text>
            </Pressable>
          ) : (
            <Text
              style={[styles.placeholderHint, { color: colors.textSecondary }]}
            >
              {t("record.notFoundHint")}
            </Text>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 24 },

  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    ...rounded(16),
    padding: 14,
    marginBottom: 12,
  },
  noticeText: { flex: 1, fontSize: 14, lineHeight: 20 },

  bottomBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },

  card: {
    ...rounded(20),
    padding: 16,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 12,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  cardRowIcon: {
    width: 36,
    height: 36,
    ...rounded(14),
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  cardRowBody: { flex: 1, paddingTop: 2 },
  cardRowLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  cardRowValue: {
    fontSize: 15,
    fontWeight: "600",
  },

  pickerField: {
    flexDirection: "row",
    alignItems: "center",
    // Looks like a `TextField`.
    ...rounded(16),
    minHeight: 50,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12,
  },
  pickerText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
  },

  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 44,
    marginTop: -4,
    marginBottom: 12,
  },
  dateLabel: { flexShrink: 1, fontSize: 16 },
  datePicker: { alignSelf: "center" },
  dateBtn: { minHeight: 44, justifyContent: "center" },

  saveBtn: {
    paddingVertical: 16,
    ...rounded(18),
    alignItems: "center",
  },
  saveBtnRaised: {
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  blockedReason: {
    fontSize: 14,
    lineHeight: 19,
    textAlign: "center",
    marginBottom: 10,
  },
  saveBtnPressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  saveBtnText: {
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  deleteBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },

  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  placeholderTitle: { fontSize: 17, fontWeight: "700", marginTop: 12 },
  placeholderHint: { fontSize: 14, marginTop: 4, textAlign: "center" },
  retryBtn: {
    marginTop: 20,
    paddingVertical: 12,
    paddingHorizontal: 20,
    ...rounded(18),
  },
  retryText: { fontSize: 15, fontWeight: "600" },
});
