import { Redirect } from "expo-router";

// The screen is gone; its records are in the history. Kept for older links.
export default function GlobalDetailScreen() {
  return <Redirect href="/history" />;
}
