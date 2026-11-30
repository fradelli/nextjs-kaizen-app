import { useSyncExternalStore } from "react";

const query = "(width < 48rem)";

/** Whether the page has the phone layout. The server has no viewport and answers false. */
export function useMobileViewport() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(query).matches ?? false,
    () => false,
  );
}

function subscribe(listener: () => void) {
  const media = window.matchMedia?.(query);
  media?.addEventListener("change", listener);
  return () => media?.removeEventListener("change", listener);
}
