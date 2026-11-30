"use client";
import { useEffect, useState } from "react";
import { trainingGridClock } from "@/features/training/ui/training-calendar";

/** Null until the browser is known, because the server has no current time of the user. */
export type CalendarClock = ReturnType<typeof trainingGridClock> | null;

export function useCalendarClock(): CalendarClock {
  const [clock, setClock] = useState<CalendarClock>(null);
  useEffect(() => {
    const update = () => setClock(trainingGridClock(new Date()));
    const initial = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 30_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return clock;
}
