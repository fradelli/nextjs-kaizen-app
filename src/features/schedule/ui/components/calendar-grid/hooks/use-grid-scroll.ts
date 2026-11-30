import { useLayoutEffect, useRef, type UIEvent } from "react";
import {
  trainingActivityMinutes,
  trainingGridClock,
} from "@/features/training/ui/training-calendar";
import type { CalendarGridProps } from "../calendar-grid.types";

const defaultMinute = 480;
const minutesAbove = 120;

/** Starts the grid at the last position of these days, or near the current time. */
export function useGridScroll({
  days,
  selectedDate,
}: Pick<CalendarGridProps, "days" | "selectedDate">) {
  const scroller = useRef<HTMLDivElement>(null);
  const restoredKey = useRef<string | null>(null);
  const scrollKey = `kaizen:training-grid-scroll:v1:${days[0]?.civilDate ?? ""}`;
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || restoredKey.current === scrollKey) return;
    restoredKey.current = scrollKey;
    const minute =
      readMinute(scrollKey) ?? Math.max(0, initialMinute(days, selectedDate) - minutesAbove);
    element.scrollTop = (minute / 60) * hourHeight(element);
    element.dataset.positioned = "true";
  }, [days, scrollKey, selectedDate]);
  function onScroll({ currentTarget }: UIEvent<HTMLElement>) {
    const height = hourHeight(currentTarget);
    if (Number.isFinite(height) && height > 0)
      storeMinute(scrollKey, (currentTarget.scrollTop / height) * 60);
  }
  return { scroller, onScroll };
}

function initialMinute(days: CalendarGridProps["days"], selectedDate: string) {
  const now = trainingGridClock(new Date());
  if (days.some((day) => day.civilDate === now.date)) return now.minute;
  const selected = days.find((day) => day.civilDate === selectedDate);
  const first = selected?.activities.map(trainingActivityMinutes).find((item) => item !== null);
  return first?.start ?? defaultMinute;
}

function hourHeight(element: HTMLElement) {
  return parseFloat(getComputedStyle(element).getPropertyValue("--hour-height"));
}

function readMinute(key: string) {
  try {
    const stored = window.sessionStorage.getItem(key);
    const minute = Number(stored);
    return stored !== null && Number.isFinite(minute) && minute >= 0 ? minute : null;
  } catch {
    // Without session storage the grid starts near the current time.
    return null;
  }
}

function storeMinute(key: string, minute: number) {
  try {
    window.sessionStorage.setItem(key, String(minute));
  } catch {
    // Scrolling remains available without storing its position.
  }
}
