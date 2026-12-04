const TRAINING_TIME_ZONE = "America/Sao_Paulo";

export function isTrainingAgendaDateEditable(civilDate: string): boolean {
  return isCivilDate(civilDate);
}

/** Execution is recorded on any date that has already started, never ahead of time. */
export function isTrainingExecutionDateEditable(civilDate: string, now = new Date()): boolean {
  return isCivilDate(civilDate) && civilDate <= readTrainingClock(now).civilDate;
}

/**
 * An activity can be marked done once its planned start has passed. Without a planned start,
 * its whole date counts.
 */
export function hasTrainingActivityStarted(
  civilDate: string,
  plannedStartMinute: number | null,
  now = new Date(),
): boolean {
  if (!isTrainingExecutionDateEditable(civilDate, now)) return false;
  const clock = readTrainingClock(now);
  return (
    civilDate < clock.civilDate || plannedStartMinute === null || plannedStartMinute <= clock.minute
  );
}

/**
 * First past date that shows the active plan: the day it was activated, or yesterday when the
 * plan is newer, so a plan never fills weeks before it existed.
 */
export function firstProjectedTrainingDate(activatedAt: Date, now = new Date()): string {
  const yesterday = shiftCivilDate(readTrainingClock(now).civilDate, -1);
  const activated = readTrainingClock(activatedAt).civilDate;
  return activated < yesterday ? activated : yesterday;
}

/** Civil date and minute of the day in the training time zone. */
export function readTrainingClock(now: Date): Readonly<{ civilDate: string; minute: number }> {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TRAINING_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const values = new Map(parts.map((part) => [part.type, part.value]));
  return {
    civilDate: `${values.get("year")}-${values.get("month")}-${values.get("day")}`,
    minute: Number(values.get("hour")) * 60 + Number(values.get("minute")),
  };
}

function shiftCivilDate(civilDate: string, days: number): string {
  const shifted = new Date(`${civilDate}T00:00:00.000Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

function isCivilDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
