import { useEffect, useEffectEvent } from "react";
import { isPageShortcut } from "@/lib/keyboard/page-shortcut";
import { daysPerWeek } from "../../../../../../domain/training-calendar-range";

const desktop = "(min-width: 48rem)";

/** D and W change the view, which phones do not have; "Hoje" owns the T shortcut. */
export function useCalendarShortcuts({ changeCount }: { changeCount: (days: number) => void }) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (!isPageShortcut(event)) return;
    const key = event.key.toLowerCase();
    if ((key === "d" || key === "w") && window.matchMedia(desktop).matches) {
      event.preventDefault();
      changeCount(key === "d" ? 1 : daysPerWeek);
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}
