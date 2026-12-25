import type { Ionicons } from "@expo/vector-icons";
import type { LabelProps } from "@expo/ui/swift-ui";

export type DropdownMenuProps = {
  /** The present choice, shown on the button. */
  label: string;
  hint: string;
  iosIcon: LabelProps["systemImage"];
  androidIcon: React.ComponentProps<typeof Ionicons>["name"];
  sections: {
    title?: string;
    items: { key: string; label: string }[];
  }[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  /** Something else to do, below the choices. */
  footer?: { label: string; onPress: () => void };
};
