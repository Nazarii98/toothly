import React from "react";
import { Host, Picker } from "@expo/ui/swift-ui";
import { frame, glassEffect, padding } from "@expo/ui/swift-ui/modifiers";
import { useAppTheme } from "../theme";
import type { SegmentedSwitchProps } from "./SegmentedSwitch.types";

const INSET = 6;
const HEIGHT = 44;

/** For use inside a SwiftUI `Host`; elsewhere use `SegmentedSwitch`. */
export function SegmentedPicker({
  options,
  selectedIndex,
  onSelect,
  label,
  width,
}: SegmentedSwitchProps) {
  return (
    <Picker
      variant="segmented"
      label={label}
      options={options}
      selectedIndex={selectedIndex}
      onOptionSelected={({ nativeEvent }) => onSelect(nativeEvent.index)}
      modifiers={[
        frame({ width: width - INSET * 2 }),
        padding({ all: INSET }),
        glassEffect({ shape: "capsule" }),
      ]}
    />
  );
}

export function SegmentedSwitch(props: SegmentedSwitchProps) {
  const { colors } = useAppTheme();
  return (
    <Host
      colorScheme={colors.isDark ? "dark" : "light"}
      style={{ width: props.width, height: HEIGHT }}
    >
      <SegmentedPicker {...props} />
    </Host>
  );
}
