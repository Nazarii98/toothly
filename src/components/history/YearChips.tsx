import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import { useTranslation } from "react-i18next";
import { ChoiceChip } from "../ChoiceChip";

type Props = {
  years: string[];
  /** Null means all years. */
  selected: string | null;
  /** Space at both ends of the row. */
  inset: number;
  onSelect: (year: string | null) => void;
};

/** Filter of the history list. */
export function YearChips({ years, selected, inset, onSelect }: Props) {
  const { t } = useTranslation();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      alwaysBounceHorizontal={false}
      contentContainerStyle={[styles.content, { paddingHorizontal: inset }]}
      accessibilityRole="radiogroup"
      accessibilityLabel={t("history.year")}
    >
      {[null, ...years].map((year) => (
        <ChoiceChip
          key={year ?? "all"}
          label={year ?? t("history.all")}
          checked={year === selected}
          onPress={() => onSelect(year)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ content: { gap: 8 } });
