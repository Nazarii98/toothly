import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";

// Kept in memory and not in a route parameter, so that it never gets into a URL.
let typed = "";

/** The email typed on the sign-in or the registration screen, for both. */
export function useSharedEmail(): [string, (email: string) => void] {
  const [email, setEmail] = useState(typed);
  // The sign-in screen stays mounted behind the registration.
  useFocusEffect(useCallback(() => setEmail(typed), []));
  const change = useCallback((next: string) => {
    typed = next;
    setEmail(next);
  }, []);
  return [email, change];
}

/** After signing in, so that the next person does not see it. */
export function forgetSharedEmail(): void {
  typed = "";
}
