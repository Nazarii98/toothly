export type SegmentedSwitchProps = {
  options: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  /** What is being chosen, for screen readers. */
  label: string;
  /** Width of the whole capsule. */
  width: number;
};
