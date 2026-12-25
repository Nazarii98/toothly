import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../theme";
import { ChoiceChip } from "./ChoiceChip";

type Props = {
  title: string;
  /** As [id, label]. */
  options: [string, string][];
  selected: string | undefined;
  /** Colour of the dot of an option, for states of a tooth. */
  colorOf?: (id: string) => string;
  disabled?: boolean;
  onChange: (id: string) => void;
};

/** Types of a record under their heading. Belongs in a "radiogroup". */
export function TypeChips({
  title,
  options,
  selected,
  colorOf,
  disabled,
  onChange,
}: Props) {
  const { colors } = useAppTheme();
  return (
    <View>
      <Text
        style={[styles.title, { color: colors.textSecondary }]}
        accessibilityRole="header"
      >
        {title}
      </Text>
      <View style={styles.chips}>
        {options.map(([id, label]) => (
          <ChoiceChip
            key={id}
            label={label}
            color={colorOf?.(id)}
            checked={id === selected}
            disabled={disabled}
            onPress={() => onChange(id)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 4,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
});
