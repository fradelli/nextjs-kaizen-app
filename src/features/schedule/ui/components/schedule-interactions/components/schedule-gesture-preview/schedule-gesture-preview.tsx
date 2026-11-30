import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { localParts } from "../../../../schedule-format";
import type { SchedulePreviewStore } from "../../schedule-interactions.types";
import { dayMinute, minuteInstant } from "../../schedule-interactions.utils";

export function ScheduleGesturePreview({
  store,
  date,
}: {
  store: SchedulePreviewStore;
  date?: string;
}) {
  const intent = useSyncExternalStore(store.subscribe, store.get, () => null);
  const t = useTranslations("schedule");
  if (!date) {
    const start =
      intent && intent.kind !== "group" ? localParts(minuteInstant(intent.start)) : null;
    const end = intent && intent.kind !== "group" ? localParts(minuteInstant(intent.end)) : null;
    const interval =
      start && end
        ? t("dragInterval", {
            start: `${start.date} ${start.time}`,
            end: `${end.date} ${end.time}`,
          })
        : "";
    const announcement = !intent
      ? ""
      : intent.error
        ? t(`errors.${intent.error}`)
        : !interval
          ? t("dragGroup")
          : intent.parent
            ? t("dragInside", { name: intent.parent.title, interval })
            : interval;
    return (
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    );
  }
  // Valid destinations are drawn as real cards by the day column.
  if (!intent?.error || intent.kind === "group") return null;
  const origin = dayMinute(date),
    start = Math.max(origin, intent.start),
    end = Math.min(origin + 1440, intent.end);
  if (end <= start) return null;
  return (
    <div
      data-schedule-invalid
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 z-20 bg-status-destructive/25"
      style={{ top: `${(start - origin) / 14.4}%`, height: `${(end - start) / 14.4}%` }}
    />
  );
}
