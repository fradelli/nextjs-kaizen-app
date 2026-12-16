import { Checkbox } from "@fradelli/ui/checkbox";
import { localParts } from "../../schedule-format";
import type { PreviewItem } from "../../schedule-preview";
import { ScheduleCard } from "../schedule-card/schedule-card";
import styles from "../schedule-card/schedule-card.module.css";

/** Inert copy of an item, shown where a gesture would place it: inside a block, or on its own. */
export function SchedulePreviewItem({
  item,
  showTime = false,
}: {
  item: PreviewItem;
  /** Items drawn inside a block show no time, as the saved ones. */
  showTime?: boolean;
}) {
  return (
    <ScheduleCard
      inert
      aria-hidden="true"
      data-schedule-preview
      className={styles.preview}
      title={item.title}
      time={showTime ? localParts(item.startsAt).time : null}
      colorKey={item.colorKey}
      leading={item.completed !== undefined && <Checkbox checked={item.completed} tabIndex={-1} />}
    />
  );
}
