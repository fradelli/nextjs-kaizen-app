import { useEffect, useEffectEvent } from "react";
import { isPageShortcut } from "@/lib/keyboard/page-shortcut";
import { daysPerWeek } from "../../../../../../domain/training-calendar-range";

const desktop = "(min-width: 48rem)";

/** T goes to today; D and W change the view, which phones do not have. */
export function useCalendarShortcuts({
  goToToday,
  changeCount,
}: {
  goToToday: () => void;
  changeCount: (days: number) => void;
}) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (!isPageShortcut(event)) return;
    const key = event.key.toLowerCase();
    if (key === "t") {
      event.preventDefault();
      goToToday();
    } else if ((key === "d" || key === "w") && window.matchMedia(desktop).matches) {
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
