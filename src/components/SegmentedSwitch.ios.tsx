import React from "react";
import { Picker } from "@expo/ui/swift-ui";
import { frame, glassEffect, padding } from "@expo/ui/swift-ui/modifiers";
import type { SegmentedSwitchProps } from "./SegmentedSwitch.types";

/** Around the native control, which is 32 high. */
const INSET = 7;

/** For use inside a SwiftUI `Host`. */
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
