import React from "react";
import { Sheet } from "./Sheet";
import { SheetOption } from "./SheetOption";
import { StatusDot } from "./StatusDot";
import { optionsWith, type StatusMaps } from "../types";
import { UNKNOWN_COLOR } from "../utils/colors";
import { useTranslation } from "react-i18next";

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  selected?: string;
  maps: StatusMaps;
  onSelect: (value: string) => void;
  /** Off for anything but tooth states: only they have a colour. */
  showColors?: boolean;
};

export function StatusPickerModal({
  visible,
  onClose,
  title,
  selected,
  maps,
  onSelect,
  showColors = true,
}: Props) {
  const { t } = useTranslation();
  const options = optionsWith(
    maps,
    selected,
    t(showColors ? "statuses.deletedStatus" : "statuses.deletedCategory"),
  );

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {options.map(([value, label]) => (
        <SheetOption
          key={value}
          label={label}
          selected={selected === value}
          onPress={() => onSelect(value)}
          leading={
            showColors && (
              <StatusDot
                size={14}
                color={maps.borderColors[value] ?? UNKNOWN_COLOR}
              />
            )
          }
        />
      ))}
    </Sheet>
  );
}
