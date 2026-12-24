import React, { useEffect, useState, useSyncExternalStore } from "react";
import { AccessibilityInfo, Animated, type ViewProps } from "react-native";

// Motion stays off until the setting is known, so nobody gets it by accident.
let reduceMotion = true;
const listeners = new Set<() => void>();

function setReduceMotion(value: boolean) {
  reduceMotion = value;
  listeners.forEach((listener) => listener());
}

AccessibilityInfo.isReduceMotionEnabled()
  .then(setReduceMotion)
  .catch(() => {});
AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useReduceMotion(): boolean {
  return useSyncExternalStore(subscribe, () => reduceMotion);
}

/** Fades its content in once; give it a new key to play it again. */
export function FadeIn({ style, children, ...rest }: ViewProps) {
  const still = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(still ? 1 : 0));

  useEffect(() => {
    if (still) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [still, progress]);

  return (
    <Animated.View {...rest} style={[style, { opacity: progress }]}>
      {children}
    </Animated.View>
  );
}
