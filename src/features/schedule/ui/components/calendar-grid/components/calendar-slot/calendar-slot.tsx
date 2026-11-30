import type { ReactNode } from "react";
import { placeWithin } from "../../../../schedule-layout";
import styles from "../../calendar-grid.module.css";
import type { DaySlot } from "../calendar-day-column/calendar-day-column.types";

/** Place of an entry in its day, beside the entries that overlap it. */
export function CalendarSlot({
  slot: { entry, role, saved },
  elapsed,
  children,
}: {
  slot: DaySlot;
  elapsed: boolean;
  children: ReactNode;
}) {
  const block = saved?.item.kind === "activity" ? saved : undefined;
  return (
    <div
      className={styles.slot}
      data-schedule-slot={block?.id}
      data-start={block?.start}
      data-end={block?.end}
      data-left={block && block.lane / block.laneCount}
      data-right={block && (block.lane + 1) / block.laneCount}
      data-elapsed={elapsed || undefined}
      style={{
        ...placeWithin(entry),
        left: `calc(${(entry.lane / entry.laneCount) * 100}% + 3px)`,
        width: `calc(${100 / entry.laneCount}% - 6px)`,
        opacity: role === "carried" ? 0 : undefined,
      }}
    >
      {children}
    </div>
  );
}
