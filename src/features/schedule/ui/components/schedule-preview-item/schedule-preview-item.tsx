import { Checkbox } from "@fradelli/ui/checkbox";
import type { PreviewItem } from "../../schedule-preview";
import { ScheduleCard } from "../schedule-card/schedule-card";
import styles from "../schedule-card/schedule-card.module.css";

/** Inert copy of an item, shown inside the block where a gesture would place it. */
export function SchedulePreviewItem({ item }: { item: PreviewItem }) {
  return (
    <ScheduleCard
      inert
      aria-hidden="true"
      data-schedule-preview
      className={styles.preview}
      title={item.title}
      colorKey={item.colorKey}
      leading={item.completed !== undefined && <Checkbox checked={item.completed} tabIndex={-1} />}
    />
  );
}
