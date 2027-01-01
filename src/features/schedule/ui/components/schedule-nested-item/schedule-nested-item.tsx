import type { ReactNode } from "react";
import { clipToDay, placeWithin } from "../../schedule-layout";
import type { Interval } from "../../schedule-minutes";
import styles from "../schedule-card/schedule-card.module.css";

/** Places an item inside its block, in the part of both that belongs to the day. */
export function ScheduleNestedItem({
  item,
  block,
  date,
  hidden = false,
  children,
}: {
  item: { startsAt: string; endsAt: string };
  block: Interval;
  date: string;
  /** Stays mounted for the drag, as an outline or hidden, while the preview takes its place. */
  hidden?: boolean;
  children: ReactNode;
}) {
  const clip = clipToDay(date, item.startsAt, item.endsAt);
  if (clip.end <= clip.start) return null;
  return (
    <div
      className={styles.nested}
      data-carried={hidden || undefined}
      style={placeWithin(clip, block)}
    >
      {children}
    </div>
  );
}
