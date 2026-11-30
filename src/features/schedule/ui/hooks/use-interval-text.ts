import { useTranslations } from "next-intl";
import { localParts } from "../schedule-format";
import { intervalInstants, type Interval } from "../schedule-minutes";

/** Start and end of an interval, for labels and announcements. */
export function useIntervalText() {
  const t = useTranslations("schedule");
  return (interval: Interval) => {
    const { startsAt, endsAt } = intervalInstants(interval);
    return t("dragInterval", { start: dateAndTime(startsAt), end: dateAndTime(endsAt) });
  };
}

function dateAndTime(instant: string) {
  const { date, time } = localParts(instant);
  return `${date} ${time}`;
}
