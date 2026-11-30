import { localParts } from "../../schedule-format";
import { isTimed, type TimedActivity } from "../../schedule-intent";
import { clipToDay, isInside } from "../../schedule-layout";
import type { PreviewItem, SchedulePreview } from "../../schedule-preview";
import { ScheduleCard } from "../schedule-card/schedule-card";
import { ScheduleNestedItem } from "../schedule-nested-item/schedule-nested-item";
import { SchedulePreviewItem } from "../schedule-preview-item/schedule-preview-item";
import styles from "../schedule-card/schedule-card.module.css";

/** Inert copy of an activity, shown where a gesture would place it. */
export function SchedulePreviewCard({
  activity,
  preview,
  date,
}: {
  activity: TimedActivity;
  preview: SchedulePreview;
  date: string;
}) {
  const block = clipToDay(date, activity.startsAt, activity.endsAt);
  return (
    <ScheduleCard
      inert
      aria-hidden="true"
      data-schedule-preview
      className={styles.preview}
      title={activity.title}
      time={localParts(activity.startsAt).time}
      colorKey={activity.colorKey}
    >
      {itemsInside(activity, preview).map((item) => (
        <ScheduleNestedItem key={item.id} item={item} block={block} date={date}>
          <SchedulePreviewItem item={item} />
        </ScheduleNestedItem>
      ))}
    </ScheduleCard>
  );
}

/** The carried task, or what stays inside the block at its new time. */
function itemsInside(activity: TimedActivity, { item, schedule }: SchedulePreview): PreviewItem[] {
  if (item) return [item];
  return [...schedule.reservations, ...schedule.activities.filter(isTimed)].filter(
    (row) => row.parentActivityId === activity.id && isInside(row, activity),
  );
}
