import { useEffect, useEffectEvent } from "react";

import { isPageShortcut } from "@/lib/keyboard/page-shortcut";

/** T goes to today, unless a field, dialog, or menu has the key. */
export function useTodayShortcut(goToToday: () => void) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (!isPageShortcut(event) || event.key.toLowerCase() !== "t") return;
    event.preventDefault();
    goToToday();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}
