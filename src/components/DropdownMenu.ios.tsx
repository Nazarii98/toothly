import React from "react";
import { StyleSheet } from "react-native";
import {
  Button,
  ContextMenu,
  Host,
  HStack,
  Label,
  Section,
  Spacer,
} from "@expo/ui/swift-ui";
import {
  accessibilityHint,
  accessibilityLabel,
  buttonStyle,
  foregroundStyle,
  frame,
  padding,
} from "@expo/ui/swift-ui/modifiers";
import { useAppTheme } from "../theme";
import type { DropdownMenuProps } from "./DropdownMenu.types";

const MAX_LABEL_LENGTH = 18;

/** For use inside a SwiftUI `Host`. */
export function GlassMenu({
  label,
  hint,
  iosIcon,
  sections,
  selectedKey,
  onSelect,
  actions,
}: DropdownMenuProps) {
  const { colors } = useAppTheme();
  // SwiftUI would wrap a long label and push what is beside it off screen.
  const shortLabel =
    label.length > MAX_LABEL_LENGTH
      ? `${label.slice(0, MAX_LABEL_LENGTH - 1).trimEnd()}…`
      : label;

  return (
    // The glass belongs to the menu itself. A glass button inside the trigger is
    // cut to a rectangle after the menu has closed.
    <ContextMenu
      modifiers={[
        buttonStyle("glass"),
        accessibilityLabel(label),
        accessibilityHint(hint),
      ]}
    >
      <ContextMenu.Trigger>
        <Label
          title={shortLabel}
          systemImage={iosIcon}
          color={colors.accent}
          modifiers={[
            foregroundStyle(colors.accent),
            padding({ horizontal: 4 }),
            // The glass adds 15, which makes it as high as a `SegmentedPicker`.
            frame({ height: 31 }),
          ]}
        />
      </ContextMenu.Trigger>
      <ContextMenu.Items>
        {sections.map(({ title, items }, i) => {
          const buttons = items.map((item) => (
            <Button
              key={item.key}
              systemImage={item.key === selectedKey ? "checkmark" : undefined}
              onPress={() => onSelect(item.key)}
            >
              {item.label}
            </Button>
          ));
          return title ? (
            <Section key={i} title={title}>
              {buttons}
            </Section>
          ) : (
            buttons
          );
        })}
        {actions ? (
          <Section>
            {actions.map((action) => (
              <Button
                key={action.label}
                systemImage={action.iosIcon}
                onPress={action.onPress}
              >
                {action.label}
              </Button>
            ))}
          </Section>
        ) : null}
      </ContextMenu.Items>
    </ContextMenu>
  );
}

/** A button with a menu, at the right end of its place. */
export function DropdownMenu(props: DropdownMenuProps) {
  const { colors } = useAppTheme();
  return (
    <Host colorScheme={colors.isDark ? "dark" : "light"} style={styles.host}>
      <HStack alignment="center">
        <Spacer />
        <GlassMenu {...props} />
      </HStack>
    </Host>
  );
}

const styles = StyleSheet.create({
  // Fixed, so that another label does not change the layout around it.
  host: { width: 200, height: 46 },
});
