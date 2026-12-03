import { useSyncExternalStore } from "react";

import { resolveLocale, type AppLocale } from "./locale";

const localeCookie = "kaizen_locale=";

/** Resolves the locale in the browser with the same rule the server applies to the request. */
export function readBrowserLocale(cookie: string, languages: readonly string[]): AppLocale {
  const preference = cookie
    .split(";")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(localeCookie))
    ?.slice(localeCookie.length);
  return resolveLocale(languages.join(","), preference);
}

const subscribe = () => () => {};

/**
 * Locale for screens rendered outside the root layout, where the server-resolved locale is not
 * available. Server rendering uses the fallback; the browser value replaces it after hydration.
 */
export function useBrowserLocale(fallback: AppLocale = "en"): AppLocale {
  return useSyncExternalStore(
    subscribe,
    () => readBrowserLocale(document.cookie, navigator.languages),
    () => fallback,
  );
}
