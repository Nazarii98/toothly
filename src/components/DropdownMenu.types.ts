import type { Ionicons } from "@expo/vector-icons";
import type { LabelProps } from "@expo/ui/swift-ui";

type IosIcon = LabelProps["systemImage"];
type AndroidIcon = React.ComponentProps<typeof Ionicons>["name"];

export type DropdownMenuProps = {
  /** The present choice, shown on the button. */
  label: string;
  hint: string;
  iosIcon: IosIcon;
  androidIcon: AndroidIcon;
  sections: {
    title?: string;
    items: { key: string; label: string }[];
  }[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  /** Something else to do, below the choices. */
  actions?: {
    label: string;
    iosIcon: IosIcon;
    androidIcon: AndroidIcon;
    onPress: () => void;
  }[];
};
