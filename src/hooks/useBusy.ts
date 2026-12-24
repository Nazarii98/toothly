import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Runs one operation at a time. The ref blocks a second tap that arrives
 * before React has re-rendered the disabled button.
 */
export function useBusy(): [
  boolean,
  (operation: () => Promise<void>) => Promise<void>,
] {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async (operation: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await operation();
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }, []);

  return [busy, run];
}
