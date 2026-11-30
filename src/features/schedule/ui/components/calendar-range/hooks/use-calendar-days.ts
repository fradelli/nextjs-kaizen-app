import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { CivilDate } from "@/features/training/domain/training-day.types";
import { CalendarDayCache } from "../calendar-range.cache";
import type { CalendarDay, VisibleDay } from "../calendar-range.types";

export function useCalendarDays(initialDays: readonly CalendarDay[], dates: readonly CivilDate[]) {
  const [cache] = useState(() => new CalendarDayCache(initialDays));
  const { days: loaded, failed } = useSyncExternalStore(
    cache.subscribe,
    cache.snapshot,
    cache.snapshot,
  );
  useEffect(() => cache.refresh(initialDays), [cache, initialDays]);
  useEffect(() => cache.show(dates), [cache, dates]);
  useEffect(() => () => cache.cancelReads(), [cache]);
  const days = useMemo(
    () =>
      dates.map(
        (civilDate): VisibleDay =>
          loaded.get(civilDate) ?? { state: "loading", civilDate, activities: [] },
      ),
    [dates, loaded],
  );
  return { cache, days, hasFailure: dates.some((date) => failed.has(date)) };
}
