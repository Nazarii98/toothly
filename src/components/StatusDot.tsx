import React from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { useAppTheme } from "../theme";
import { outlineColor } from "../utils/colors";

type Props = {
  /** Without a colour the dot is an empty ring: there is no status. */
  color?: string;
  size?: number;
  /** Ring colour on a background other than a card. */
  ring?: string;
  style?: StyleProp<ViewStyle>;
};

/** The colour mark of a status or category. */
export function StatusDot({ color, size = 12, ring, style }: Props) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          borderWidth: ring || !color ? 1.5 : 1,
          // The same as the fill unless that is hard to see on the card.
          borderColor:
            ring ?? (color ? outlineColor(color, colors) : colors.textTertiary),
        },
        style,
      ]}
    />
  );
}
