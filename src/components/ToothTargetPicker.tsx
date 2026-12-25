import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme";
import { Sheet } from "./Sheet";
import { SheetOption } from "./SheetOption";
import type { AppData, ToothId } from "../types";
import { offeredTeeth } from "../utils/childTeeth";
import type { ChildTeeth } from "../utils/dentition";
import { placeOf, toothName } from "../utils/teeth";

const QUADRANTS = ["1", "2", "3", "4"] as const;

type Props = {
  visible: boolean;
  onClose: () => void;
  /** `null` is the whole oral cavity. */
  selected: ToothId | null;
  onSelect: (target: ToothId | null) => void;
  teeth: AppData["teeth"];
  child: ChildTeeth | undefined;
};

export function ToothTargetPicker({
  visible,
  onClose,
  selected,
  onSelect,
  teeth,
  child,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const offered = useMemo(() => offeredTeeth(teeth, child), [teeth, child]);

  return (
    <Sheet visible={visible} onClose={onClose} title={t("record.binding")}>
      <SheetOption
        label={t("record.oralCavityGeneral")}
        selected={selected === null}
        onPress={() => onSelect(null)}
        leading={
          <Ionicons
            name="medical"
            size={18}
            color={colors.accent}
            style={styles.leading}
          />
        }
      />
      {QUADRANTS.map((q) => (
        <View key={q}>
          <Text
            style={[styles.group, { color: colors.textTertiary }]}
            accessibilityRole="header"
          >
            {t(`quadrantLabels.${q}`, { defaultValue: q })}
          </Text>
          {offered
            .filter(({ id }) => placeOf(id)[0] === q)
            .map(({ id, notYet }) => {
              const name = toothName(id, t);
              const description = notYet ? t("tooth.notYet") : undefined;
              return (
                <SheetOption
                  key={id}
                  label={name}
                  description={description}
                  accessibilityLabel={[id, name, description]
                    .filter(Boolean)
                    .join(", ")}
                  selected={selected === id}
                  onPress={() => onSelect(id)}
                  leading={
                    <Text
                      style={[
                        styles.leading,
                        styles.toothNum,
                        { color: colors.accent },
                      ]}
                    >
                      {id}
                    </Text>
                  }
                />
              );
            })}
        </View>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: {
    fontSize: 13,
    fontWeight: "600",
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 6,
  },
  leading: { minWidth: 24, textAlign: "center" },
  toothNum: { fontSize: 15, fontWeight: "700" },
});
