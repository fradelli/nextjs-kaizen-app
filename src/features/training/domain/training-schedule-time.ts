export const plannedClockPattern = /^([01]\d|2[0-3]):(00|15|30|45)$/;

const QUARTER_HOUR = 15;
/** Last start that still leaves one quarter hour before the last slot of the grid (23:45). */
const LATEST_SAME_DAY_START_MINUTE = 23 * 60 + 30;
const LATEST_SAME_DAY_END_MINUTE = 23 * 60 + 45;

export function roundUpToQuarterHour(minutes: number) {
  return Math.ceil(minutes / QUARTER_HOUR) * QUARTER_HOUR;
}

/** Up to 7 minutes past a quarter rounds down, from 8 minutes it rounds up: 10:07 → 10:00, 10:08 → 10:15. */
export function roundToNearestQuarterHour(minutes: number) {
  return Math.round(minutes / QUARTER_HOUR) * QUARTER_HOUR;
}

/**
 * Planned interval of a workout started now: start at the nearest quarter hour and last the
 * workout duration rounded up. Both stay on the current date and on the 15-minute grid.
 */
export function planTrainingStartToday(
  currentMinute: number,
  durationMinutes: number,
): Readonly<{ plannedStartMinute: number; plannedEndMinute: number }> {
  const plannedStartMinute = Math.min(
    roundToNearestQuarterHour(currentMinute),
    LATEST_SAME_DAY_START_MINUTE,
  );
  const plannedEndMinute = Math.min(
    plannedStartMinute + Math.max(QUARTER_HOUR, roundUpToQuarterHour(durationMinutes)),
    LATEST_SAME_DAY_END_MINUTE,
  );
  return { plannedStartMinute, plannedEndMinute };
}

/**
 * Planned interval of a warm-up that ends when its activity starts. It stays on the civil date of
 * the activity, so an activity at 00:00 has no room for one.
 */
export function planWarmupBefore(
  activityStartMinute: number,
  durationMinutes: number,
): Readonly<{ plannedStartMinute: number; plannedEndMinute: number }> | null {
  if (activityStartMinute <= 0) return null;
  return {
    plannedStartMinute: Math.max(0, activityStartMinute - durationMinutes),
    plannedEndMinute: activityStartMinute,
  };
}

export function formatPlannedClock(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}
