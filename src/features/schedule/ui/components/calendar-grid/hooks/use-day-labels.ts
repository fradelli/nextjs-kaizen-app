import { useFormatter } from "next-intl";

/** Names of civil dates, which have no time zone. */
export function useDayLabels() {
  const format = useFormatter();
  const noon = (date: string) => new Date(`${date}T12:00:00Z`);
  return {
    formatDay: (date: string) =>
      format.dateTime(noon(date), { timeZone: "UTC", weekday: "short", day: "numeric" }),
    formatWeekday: (date: string) =>
      format.dateTime(noon(date), { timeZone: "UTC", weekday: "short" }),
  };
}
