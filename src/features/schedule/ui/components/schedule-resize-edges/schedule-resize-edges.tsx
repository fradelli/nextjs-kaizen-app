import { useTranslations } from "next-intl";
import { Button } from "@fradelli/ui/button";
import type { TimedActivity } from "../../schedule-intent";
import { containsInterval, dayInterval, instantInterval } from "../../schedule-minutes";
import type { ScheduleGesture } from "../schedule-interactions/gesture/schedule-gesture";
import styles from "../schedule-card/schedule-card.module.css";

/** Edges that resize by pointer. The card itself resizes by keyboard, so they are not tab stops. */
export function ScheduleResizeEdges({
  activity,
  date,
  gesture,
  disabled,
  onOpen,
}: {
  activity: TimedActivity;
  date: string;
  gesture: ScheduleGesture;
  disabled: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("schedule");
  const day = dayInterval(date);
  const { start, end } = instantInterval(activity);
  // A segment owns only the real edges, not each midnight.
  const edges = [
    { edge: "start", at: start, label: "resizeStartNamed" },
    { edge: "end", at: end, label: "resizeNamed" },
  ] as const;
  return edges
    .filter(({ at }) => containsInterval(day, { start: at, end: at }))
    .map(({ edge, label }) => (
      <Button
        key={edge}
        variant="ghost"
        tabIndex={-1}
        data-no-drag
        data-edge={edge}
        className={styles.resize}
        aria-label={t(label, { name: activity.title })}
        disabled={disabled}
        onPointerDown={(event) => gesture.beginResize(event, activity, edge)}
        onClick={onOpen}
      />
    ));
}
