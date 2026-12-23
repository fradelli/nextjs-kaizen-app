export const dayMilliseconds = 86_400_000;

const timeZone = "America/Sao_Paulo";
const civilFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Civil date and time of an instant in Sao Paulo. */
export function civilParts(value: Date) {
  const parts = new Map(civilFormatter.formatToParts(value).map((part) => [part.type, part.value]));
  return {
    date: `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}`,
    time: `${parts.get("hour")}:${parts.get("minute")}`,
  };
}

/** Instant of a civil date and time in Sao Paulo. */
export function civilInstant(date: string, time = "00:00"): Date {
  return new Date(`${date}T${time}:00-03:00`);
}

/** Instants where a civil day starts and where the next one does. */
export function civilDay(date: string) {
  const start = civilInstant(date);
  return { start, end: new Date(start.getTime() + dayMilliseconds) };
}

export function civilDate(value: Date): string {
  return civilParts(value).date;
}

export function isQuarterHour(value: Date): boolean {
  return (
    Number.isFinite(value.getTime()) &&
    value.getUTCSeconds() === 0 &&
    value.getUTCMilliseconds() === 0 &&
    value.getUTCMinutes() % 15 === 0
  );
}

export function contains(start: Date, end: Date, innerStart: Date, innerEnd: Date): boolean {
  return innerStart >= start && innerEnd <= end;
}

export type Interval = { startsAt: Date; endsAt: Date };

/** In the activity form, changing both edges is a move. Changing only one is a resize. */
export function isMove(before: Interval, after: Interval): boolean {
  return +before.startsAt !== +after.startsAt && +before.endsAt !== +after.endsAt;
}

export function intervalDates(start: Date, end: Date): string[] {
  const first = civilDate(start);
  const last = civilDate(new Date(end.getTime() - 1));
  const dates: string[] = [];
  const cursor = new Date(first + "T12:00:00Z");
  while (cursor.toISOString().slice(0, 10) <= last) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}
