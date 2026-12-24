import React, { lazy, Suspense } from "react";
import { ActivityIndicator } from "react-native";
import { useAppTheme } from "../theme";

// Loaded on first use, so that the 2D chart does not pay for the 3D view.
const DentalChart3D = lazy(() =>
  import("./DentalChart3D").then((m) => ({ default: m.DentalChart3D })),
);

type Props = React.ComponentProps<typeof DentalChart3D> & {
  /** The view does not work here, and nothing is shown in its place. */
  onError: () => void;
};

export function LazyDentalChart3D(props: Props) {
  const { colors } = useAppTheme();
  return (
    <ErrorBoundary onError={props.onError}>
      <Suspense
        fallback={<ActivityIndicator size="large" color={colors.accent} />}
      >
        <DentalChart3D {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}

class ErrorBoundary extends React.Component<{
  onError: () => void;
  children: React.ReactNode;
}> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("3D chart failed:", error);
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
