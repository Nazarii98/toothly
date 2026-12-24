import React, { memo } from "react";
import { G, Path } from "react-native-svg";
import type { ToothShape } from "./shapes";

/** Extracted teeth leave a socket and crowns shine, as in the 3D chart. */
export type ToothKind = "enamel" | "metal" | "socket";

type Props = {
  shape: ToothShape;
  kind: ToothKind;
  /** Id of the gradient of the tooth's status, if it has one. */
  tintId?: string;
  tintColor?: string;
  pressed: boolean;
};

export const ToothDrawing = memo(function ToothDrawing({
  shape: { outline, pits, grooves, raised },
  kind,
  tintId,
  tintColor,
  pressed,
}: Props) {
  if (kind === "socket") {
    return (
      <G opacity={pressed ? 0.7 : 1}>
        <Path d={outline} fill="url(#socket)" />
        <Path d={raised} fill="#fff" fillOpacity={0.1} />
        <Path d={grooves} fill="#6d2f33" fillOpacity={0.35} />
        <Path
          d={outline}
          fill="none"
          stroke="#fff"
          strokeOpacity={0.55}
          strokeWidth={0.35}
          strokeDasharray="1.3 0.9"
        />
      </G>
    );
  }
  const metal = kind === "metal";
  return (
    <G opacity={pressed ? 0.7 : 1}>
      <Path d={outline} fill="url(#enamel)" />
      {tintId && (
        <Path
          d={outline}
          fill={`url(#${tintId})`}
          stroke={tintColor}
          strokeOpacity={0.9}
          strokeWidth={0.45}
        />
      )}
      <Path d={pits} fill="#6b4a33" fillOpacity={metal ? 0.3 : 0.16} />
      <Path
        d={raised}
        fill="#fff"
        fillOpacity={metal ? 0.42 : tintId ? 0.26 : 0.75}
      />
      <Path d={grooves} fill="#5a3a28" fillOpacity={0.42} />
      <Path d={outline} fill="url(#gloss)" />
      {!tintId && (
        <Path d={outline} fill="none" stroke="#b08468" strokeWidth={0.3} />
      )}
    </G>
  );
});
