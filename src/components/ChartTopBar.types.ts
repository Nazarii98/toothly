import type { Profile } from "../store/profileStore";

export type ChartView = "2d" | "3d";

export const CHART_VIEWS: ChartView[] = ["2d", "3d"];
/** The same in every language. */
export const CHART_VIEW_LABELS = ["2D", "3D"];
export const CHART_VIEW_WIDTH = 116;

export type ChartTopBarProps = {
  profiles: Profile[];
  currentProfileId: string | null;
  profileName: string;
  /** null until the saved choice is read. */
  view: ChartView | null;
  onSelectProfile: (id: string) => void;
  /** Opens the page of the current profile. */
  onOpenProfile: () => void;
  onAddProfile: () => void;
  onChangeView: (view: ChartView) => void;
};
