import type { ScheduleCalendarPatch } from "../../../application/schedule-command";
import { scheduleForDate } from "../../../application/schedule-range.utils";
import type { CalendarDay } from "./calendar-range.types";

/** The server action accepts at most this many dates. */
const maxCachedDays = 84;
const maxConcurrentReads = 4;

type CalendarDaysSnapshot = {
  days: ReadonlyMap<string, CalendarDay>;
  failed: ReadonlySet<string>;
};

/** Days of the open calendar. It belongs to the page, never to the shared cache of the server. */
export class CalendarDayCache {
  private readonly days = new Map<string, CalendarDay>();
  private readonly failed = new Set<string>();
  private readonly reads = new Map<string, AbortController>();
  private readonly listeners = new Set<() => void>();
  private visible: readonly string[] = [];
  private current: CalendarDaysSnapshot;

  constructor(private source: readonly CalendarDay[]) {
    this.store(source);
    this.current = this.copy();
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly snapshot = () => this.current;

  /** Reads the missing days of the dates on screen. */
  show(dates: readonly string[]) {
    this.visible = dates;
    this.readMissing();
  }

  /** Takes the days of a new render of the server. */
  refresh(source: readonly CalendarDay[]) {
    if (source === this.source) return;
    this.source = source;
    source.forEach((day) => this.cancelRead(day.civilDate));
    this.store(source);
    this.emit();
  }

  retry() {
    this.failed.clear();
    this.changed();
  }

  invalidate(dates: readonly string[]) {
    for (const date of dates) {
      this.cancelRead(date);
      this.days.delete(date);
      this.failed.delete(date);
    }
    this.changed();
  }

  applyPatch({ dates, refreshedDates, range }: ScheduleCalendarPatch) {
    for (const date of dates) {
      // A read that started before the change must not overwrite it.
      this.cancelRead(date);
      const day = this.days.get(date);
      if (!day) continue;
      if (refreshedDates.includes(date))
        this.days.set(date, { ...day, schedule: scheduleForDate(range, date) });
      else this.days.delete(date);
    }
    this.changed();
  }

  cancelReads() {
    [...this.reads.keys()].forEach((date) => this.cancelRead(date));
  }

  private changed() {
    this.readMissing();
    this.emit();
  }

  private emit() {
    this.current = this.copy();
    this.listeners.forEach((listener) => listener());
  }

  private copy(): CalendarDaysSnapshot {
    return { days: new Map(this.days), failed: new Set(this.failed) };
  }

  private readMissing() {
    for (const date of this.visible) {
      if (this.reads.size >= maxConcurrentReads) break;
      if (this.days.has(date) || this.reads.has(date) || this.failed.has(date)) continue;
      void this.read(date);
    }
  }

  private async read(date: string) {
    const controller = new AbortController();
    this.reads.set(date, controller);
    const day = await fetchDay(date, controller.signal);
    if (controller.signal.aborted) return;
    this.reads.delete(date);
    if (day) this.store([day]);
    else this.failed.add(date);
    this.changed();
  }

  private cancelRead(date: string) {
    this.reads.get(date)?.abort();
    this.reads.delete(date);
  }

  private store(days: readonly CalendarDay[]) {
    days.forEach((day) => this.days.set(day.civilDate, day));
    for (const date of this.days.keys()) {
      if (this.days.size <= maxCachedDays) break;
      if (!this.visible.includes(date)) this.days.delete(date);
    }
  }
}

async function fetchDay(date: string, signal: AbortSignal): Promise<CalendarDay | null> {
  try {
    const response = await fetch(`/workout/calendar-day?date=${date}`, {
      signal,
      cache: "no-store",
    });
    if (!response.ok) return null;
    const day: CalendarDay = await response.json();
    return day.civilDate === date ? day : null;
  } catch {
    return null;
  }
}
