import { Card, CardTitle } from "@fradelli/ui/card";
import { Checkbox } from "@fradelli/ui/checkbox";
import type { ScheduleActivity } from "../schedule-workspace/schedule-workspace.types";
import type { PreviewItem } from "../../schedule-preview";
import { localParts } from "../../schedule-format";
import { clipToDay } from "../../schedule-layout";
import { scheduleCardColors } from "../schedule-card/schedule-card.utils";
import styles from "../schedule-card/schedule-card.module.css";

/** Inert copy of a schedule card, shown where a gesture would place it. */
export function SchedulePreviewCard({
  row,
  date,
  inside = [],
}: {
  row: Pick<ScheduleActivity, "title" | "startsAt" | "endsAt" | "colorKey">;
  date: string;
  inside?: readonly PreviewItem[];
}) {
  const parent = clipToDay(date, row.startsAt!, row.endsAt!);
  const duration = parent.end - parent.start;
  return (
    <Card
      inert
      aria-hidden="true"
      data-schedule-preview
      size="sm"
      surface="solid"
      className={`${styles.card} ${styles.preview}`}
      style={scheduleCardColors(row.colorKey)}
    >
      <div className={styles.open}>
        <span className={styles.time}>{localParts(row.startsAt!).time}</span>
        <CardTitle className={styles.title}>{row.title}</CardTitle>
      </div>
      {inside.map((item) => {
        const clip = clipToDay(date, item.startsAt, item.endsAt);
        return (
          <div
            key={item.id}
            className={styles.nested}
            style={{
              top: `${((clip.start - parent.start) / duration) * 100}%`,
              height: `${((clip.end - clip.start) / duration) * 100}%`,
            }}
          >
            <SchedulePreviewItem item={item} />
          </div>
        );
      })}
    </Card>
  );
}

export function SchedulePreviewItem({ item }: { item: PreviewItem }) {
  return (
    <Card
      inert
      aria-hidden="true"
      data-schedule-preview
      size="sm"
      surface="solid"
      className={`${styles.card} ${styles.preview}`}
      style={scheduleCardColors(item.colorKey)}
    >
      <div className="flex h-full min-w-0">
        {item.completed !== undefined && (
          <div className="pl-1 pt-1">
            <Checkbox checked={item.completed} tabIndex={-1} />
          </div>
        )}
        <div className={styles.open}>
          <CardTitle className={styles.title}>{item.title}</CardTitle>
        </div>
      </div>
    </Card>
  );
}
