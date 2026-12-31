import { clockTime, minutesPerDay, snapMinutes } from "../../schedule-minutes";

/** Every time of a day that the schedule accepts. */
export const clockOptions = Array.from({ length: minutesPerDay / snapMinutes }, (_, slot) => {
  const value = clockTime(slot * snapMinutes);
  return { value, label: value };
});
