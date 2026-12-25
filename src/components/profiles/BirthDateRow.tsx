import React, { useState } from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useTranslation } from "react-i18next";
import { rounded, useAppTheme } from "../../theme";
import { parseBirthDate, yearsAgo } from "../../utils/childTeeth";
import { toDayKey } from "../../utils/historyItems";
import { formatLongDate } from "../../utils/recordForm";

/** Where the wheel starts when no date is set. */
const FIRST_SHOWN_AGE = 6;

type Props = {
  /** YYYY-MM-DD */
  value: string | null;
  onChange: (value: string | null) => void;
  /** Without it the date can only be changed. */
  clearable?: boolean;
  disabled?: boolean;
};

export function BirthDateRow({
  value,
  onChange,
  clearable = false,
  disabled = false,
}: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  // Kept stable: a new object on every render re-triggers the Android dialog.
  const [today] = useState(() => new Date());
  const [firstShown] = useState(() => yearsAgo(FIRST_SHOWN_AGE));
  const [shownOnOpen, setShownOnOpen] = useState(firstShown);

  const label = t("profiles.birthDate");
  const text = value
    ? formatLongDate(parseBirthDate(value), i18n.language, t)
    : t("profiles.birthDateNotSet");

  const toggle = () => {
    Keyboard.dismiss();
    setShownOnOpen(value ? parseBirthDate(value) : firstShown);
    // The wheel already shows a date, so the row must show the same one.
    if (Platform.OS === "ios" && !open && !value)
      onChange(toDayKey(firstShown));
    setOpen(!open);
  };

  const handleChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setOpen(false);
    if (event.type === "set" && selected) onChange(toDayKey(selected));
  };

  const clear = () => {
    setOpen(false);
    onChange(null);
  };

  return (
    <View style={[styles.field, { backgroundColor: colors.inputBg }]}>
      <View style={styles.row}>
        <Pressable
          style={({ pressed }) => [styles.main, pressed && styles.pressed]}
          onPress={toggle}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${text}`}
          accessibilityState={{ disabled, expanded: open }}
        >
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
          <Text
            style={[
              styles.value,
              { color: value ? colors.text : colors.textTertiary },
            ]}
          >
            {text}
          </Text>
        </Pressable>
        {clearable && value && (
          <Pressable
            style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
            onPress={clear}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={t("profiles.birthDateClear")}
          >
            <Ionicons
              name="close-circle"
              size={20}
              color={colors.textTertiary}
            />
          </Pressable>
        )}
      </View>
      {open && (
        <DateTimePicker
          value={
            Platform.OS === "ios" && value ? parseBirthDate(value) : shownOnOpen
          }
          mode="date"
          display="spinner"
          maximumDate={today}
          onChange={handleChange}
          locale={i18n.language}
          textColor={colors.text}
          themeVariant={colors.isDark ? "dark" : "light"}
          style={styles.wheel}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Looks like a `TextField`.
  field: { ...rounded(16), overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center" },
  main: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 12,
    minHeight: 50,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  label: { fontSize: 16 },
  value: { fontSize: 16, fontWeight: "600" },
  clear: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  wheel: { alignSelf: "center" },
  pressed: { opacity: 0.6 },
});
