import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";
import type { StatusMaps, ToothStatus } from "../types";

/** Fixed, because the tooth card is laid over it. */
export const LEGEND_HEIGHT = 36;
const MAX_FONT_SCALE = 1.3;

type Props = {
  statuses: ToothStatus[];
  maps: StatusMaps;
};

/** Names of the colours used on the chart. */
export function ChartLegend({ statuses, maps }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  return (
    <ScrollView
      horizontal
      style={styles.legend}
      contentContainerStyle={styles.content}
      alwaysBounceHorizontal={false}
      showsHorizontalScrollIndicator={false}
    >
      {statuses.map((status) => (
        <View key={status} style={styles.item}>
          <View
            style={[
              styles.dot,
              { backgroundColor: maps.borderColors[status] ?? "#999" },
            ]}
          />
          <Text
            style={[styles.text, { color: colors.textSecondary }]}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {maps.labels[status] ?? t("statuses.deletedStatus")}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexGrow: 0,
    height: LEGEND_HEIGHT,
  },
  content: {
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    gap: 12,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  text: {
    fontSize: 12,
  },
});
