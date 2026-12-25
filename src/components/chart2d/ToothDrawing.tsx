import React, { memo } from "react";
import { G, Path, RadialGradient, Stop } from "react-native-svg";
import type { ToothStatus } from "../../types";
import { mixColors } from "../../utils/colors";
import { isMilkTooth } from "../../utils/teeth";
import type { ToothShape } from "./chartModel";

/** Extracted teeth leave a socket and crowns shine, as in the 3D chart. */
export type ToothKind = "enamel" | "metal" | "socket";

export const kindOf = (status: ToothStatus | undefined): ToothKind =>
  status === "extracted" ? "socket" : status === "crown" ? "metal" : "enamel";

/** Middle tone of the enamel gradient. */
const ENAMEL = "#f8efe0";

/** Gradient of a state. The enamel shows through towards the edge. */
export function StatusTint({
  id,
  color,
  kind,
  print,
}: {
  id: string | undefined;
  color: string;
  kind: ToothKind;
  /** For a PDF: iOS draws see-through stops there as solid ones. */
  print?: boolean;
}) {
  const [middle, half, edge] =
    kind === "metal" ? [0.9, 0.85, 0.8] : [0.72, 0.5, 0.12];
  const stop = (offset: string, opacity: number) =>
    print ? (
      <Stop offset={offset} stopColor={mixColors(color, ENAMEL, opacity)} />
    ) : (
      <Stop offset={offset} stopColor={color} stopOpacity={opacity} />
    );
  return (
    <RadialGradient id={id} cx="0.5" cy="0.48" r="0.62">
      {stop("0", middle)}
      {stop("0.55", half)}
      {stop("1", edge)}
    </RadialGradient>
  );
}

type Props = {
  shape: ToothShape;
  kind: ToothKind;
  /** Id of the gradient of the tooth's status, if it has one. */
  tintId?: string;
  tintColor?: string;
  pressed: boolean;
  /** Without the gloss, whose see-through gradient iOS cannot put in a PDF. */
  print?: boolean;
};

export const ToothDrawing = memo(function ToothDrawing({
  shape: { id, outline, pits, grooves, raised, transform, empty },
  kind,
  tintId,
  tintColor,
  pressed,
  print,
}: Props) {
  if (empty) {
    // Still under the gum: a faint swelling.
    return (
      <Path
        d={outline}
        fill="#fff"
        fillOpacity={pressed ? 0.24 : 0.1}
        stroke="#fff"
        strokeOpacity={0.5}
        strokeWidth={0.35}
      />
    );
  }
  if (kind === "socket") {
    return (
      <G opacity={pressed ? 0.7 : 1}>
        <Path d={outline} fill="url(#socket)" />
        <G transform={transform}>
          <Path d={raised} fill="#fff" fillOpacity={0.1} />
          <Path d={grooves} fill="#6d2f33" fillOpacity={0.35} />
        </G>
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
  const milk = isMilkTooth(id);
  return (
    <G opacity={pressed ? 0.7 : 1}>
      <Path d={outline} fill={milk ? "url(#milk)" : "url(#enamel)"} />
      {tintId && (
        <Path
          d={outline}
          fill={`url(#${tintId})`}
          stroke={tintColor}
          strokeOpacity={0.9}
          strokeWidth={0.45}
        />
      )}
      <G transform={transform}>
        <Path
          d={pits}
          fill="#6b4a33"
          fillOpacity={metal ? 0.3 : milk ? 0.12 : 0.16}
        />
        <Path
          d={raised}
          fill="#fff"
          fillOpacity={metal ? 0.42 : tintId ? 0.26 : 0.75}
        />
        <Path d={grooves} fill="#5a3a28" fillOpacity={milk ? 0.36 : 0.42} />
      </G>
      {!print && <Path d={outline} fill="url(#gloss)" />}
      {!tintId && (
        <Path d={outline} fill="none" stroke="#b08468" strokeWidth={0.3} />
      )}
    </G>
  );
});
