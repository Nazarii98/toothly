import React, { memo } from "react";
import {
  Defs,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";
import type { JawModel } from "./chartModel";

/** Folds of the palate behind the front teeth. */
const PALATE_FOLDS = [
  "M50 26V58",
  "M47.500 30C44 29 41.500 30.500 39.500 33",
  "M52.500 30C56 29 58.500 30.500 60.500 33",
  "M47.500 35C43 34 39.500 35.500 37 39",
  "M52.500 35C57 34 60.500 35.500 63 39",
  "M47.500 40.500C43 39.500 38.500 41 35.500 45",
  "M52.500 40.500C57 39.500 61.500 41 64.500 45",
];

/** Gums and palate, with the shade the teeth cast on them. */
export const ChartBackdrop = memo(function ChartBackdrop({
  jaw: { gum: gums, palate, folds, shade },
}: {
  jaw: JawModel;
}) {
  const [gum, middle, top] = gums;
  return (
    <>
      <Defs>
        <LinearGradient id="gum" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#e88583" />
          <Stop offset="1" stopColor="#dc7072" />
        </LinearGradient>
        <RadialGradient id="enamel" cx="0.45" cy="0.4" r="0.68">
          <Stop offset="0" stopColor="#fffdf8" />
          <Stop offset="0.6" stopColor="#f8efe0" />
          <Stop offset="1" stopColor="#dcc7ab" />
        </RadialGradient>
        <RadialGradient id="milk" cx="0.45" cy="0.4" r="0.7">
          <Stop offset="0" stopColor="#ffffff" />
          <Stop offset="0.6" stopColor="#fbf8f3" />
          <Stop offset="1" stopColor="#e3d8cb" />
        </RadialGradient>
        <RadialGradient id="socket" cx="0.5" cy="0.45" r="0.62">
          <Stop offset="0" stopColor="#9c4a50" />
          <Stop offset="1" stopColor="#c4686b" />
        </RadialGradient>
        {/* Light from the upper left. */}
        <LinearGradient id="gloss" x1="0.1" y1="0" x2="0.8" y2="1">
          <Stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <Stop offset="0.4" stopColor="#fff" stopOpacity="0" />
          <Stop offset="0.7" stopColor="#4a2a1c" stopOpacity="0" />
          <Stop offset="1" stopColor="#4a2a1c" stopOpacity="0.2" />
        </LinearGradient>
      </Defs>

      {/* Stacked strokes instead of blur, which is not drawn everywhere. */}
      <G transform="translate(0 1)" fill="none" stroke="#000">
        {[2.4, 1.5, 0.8].map((width) => (
          <Path key={width} d={gum} strokeOpacity={0.05} strokeWidth={width} />
        ))}
      </G>

      <Path d={gum} fill="url(#gum)" />
      <Path d={middle} fill="#fff" fillOpacity={0.08} />
      <Path d={top} fill="#fff" fillOpacity={0.09} />

      {palate.map((outline) => (
        <Path key={outline} d={outline} fill="#a83a45" fillOpacity={0.1} />
      ))}
      {palate.length > 0 && (
        <G transform={folds}>
          {PALATE_FOLDS.map((fold) => (
            <G key={fold} fill="none" strokeLinecap="round">
              <Path
                d={fold}
                stroke="#8f2f3b"
                strokeOpacity={0.22}
                strokeWidth={0.9}
              />
              <Path
                d={fold}
                transform="translate(0 0.7)"
                stroke="#fff"
                strokeOpacity={0.14}
                strokeWidth={0.6}
              />
            </G>
          ))}
        </G>
      )}

      <G transform="translate(0 0.5)" fill="none" stroke="#7d1f2a">
        {[3.4, 2.2, 1.2].map((width) => (
          <Path
            key={width}
            d={shade}
            strokeOpacity={0.12}
            strokeWidth={width}
          />
        ))}
      </G>
    </>
  );
});
