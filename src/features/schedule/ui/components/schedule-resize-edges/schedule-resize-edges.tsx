import type { PointerEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@fradelli/ui/button";
import { containsInterval, dayInterval, instantInterval } from "../../schedule-minutes";
import type { Edge } from "../schedule-interactions/gesture/schedule-gesture.types";
import styles from "../schedule-card/schedule-card.module.css";

/**
 * Edges that resize by pointer. The card itself resizes by keyboard, or opens the editor that does,
 * so they are not tab stops.
 */
export function ScheduleResizeEdges({
  item,
  date,
  disabled,
  onResize,
  onOpen,
}: {
  item: { title: string; startsAt: string; endsAt: string };
  date: string;
  disabled: boolean;
  onResize: (event: PointerEvent, edge: Edge) => void;
  onOpen: () => void;
}) {
  const t = useTranslations("schedule");
  const day = dayInterval(date);
  const { start, end } = instantInterval(item);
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
        aria-label={t(label, { name: item.title })}
        disabled={disabled}
        onPointerDown={(event) => onResize(event, edge)}
        onClick={onOpen}
      />
    ));
}
