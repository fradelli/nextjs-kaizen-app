"use client";
import { useDraggable } from "@dnd-kit/react";
import { useHeld } from "@/lib/drag/use-held";
import { localParts } from "../../schedule-format";
import { isTimed } from "../../schedule-intent";
import { clipToDay, isInside } from "../../schedule-layout";
import type { SchedulePreview } from "../../schedule-preview";
import { ScheduleCard } from "../schedule-card/schedule-card";
import { isElapsed } from "../schedule-card/schedule-card.utils";
import { useScheduleInteraction } from "../schedule-interactions/schedule-interactions.context";
import { ScheduleNestedItem } from "../schedule-nested-item/schedule-nested-item";
import { SchedulePreviewItem } from "../schedule-preview-item/schedule-preview-item";
import { ScheduleReservationCard } from "../schedule-reservation-card/schedule-reservation-card";
import { ScheduleResizeEdges } from "../schedule-resize-edges/schedule-resize-edges";
import {
  useScheduleData,
  useScheduleEditorAction,
} from "../schedule-workspace/schedule-workspace.context";
import type { ScheduleActivity } from "../../../application/schedule-range";
import styles from "../schedule-card/schedule-card.module.css";

/** Activity of the schedule, with the tasks and activities inside it. */
export function ScheduleActivityCard({
  activity: snapshot,
  date,
  nested = false,
  preview = null,
}: {
  activity: ScheduleActivity;
  date: string;
  nested?: boolean;
  /** Preview of the day, when a gesture is in progress. */
  preview?: SchedulePreview | null;
}) {
  const { index, pending } = useScheduleData();
  const setEditor = useScheduleEditorAction();
  const gesture = useScheduleInteraction();
  const activity = index.activities.get(snapshot.id) ?? snapshot;
  const timed = isTimed(activity);
  const { ref, handleRef, isDragSource } = useDraggable({
    id: `activity:${activity.id}:${date}`,
    type: "activity",
    disabled: !timed || pending,
    data: { activity },
  });
  const held = useHeld(isDragSource);
  const open = () => {
    if (!gesture?.suppressesClick()) setEditor({ kind: "activity", id: activity.id, date });
  };
  const target = preview?.activityId === activity.id ? preview : null;
  // While it is resized, the day passes the new interval and the index still has the saved one.
  const { startsAt, endsAt } = target?.mode === "resize" ? snapshot : activity;
  const block = startsAt && endsAt ? clipToDay(date, startsAt, endsAt) : null;
  const incoming = target?.mode === "inside" ? target.item : undefined;
  const tasks = (index.reservationsByBlock.get(activity.id) ?? []).filter((item) =>
    isInside(item, activity),
  );
  const activities = (index.activitiesByBlock.get(activity.id) ?? [])
    .filter(isTimed)
    .filter((item) => isInside(item, activity));
  return (
    <ScheduleCard
      ref={timed ? ref : undefined}
      handleRef={timed ? handleRef : undefined}
      data-schedule-activity={activity.id}
      data-held={held}
      title={activity.title}
      time={!nested && startsAt ? localParts(startsAt).time : null}
      colorKey={activity.colorKey}
      elapsed={isElapsed(activity, date)}
      onOpen={open}
      onKeyDown={(event) => gesture?.pressKey(event, activity)}
    >
      {timed && gesture && (
        <ScheduleResizeEdges
          item={activity}
          date={date}
          disabled={pending}
          onResize={(event, edge) => gesture.beginResize(event, activity, edge)}
          onOpen={open}
        />
      )}
      {block && (
        <>
          {tasks.map((item) => (
            <ScheduleNestedItem
              key={item.id}
              item={item}
              block={block}
              date={date}
              hidden={item.id === preview?.carriedId}
            >
              <ScheduleReservationCard reservation={item} date={date} nested />
            </ScheduleNestedItem>
          ))}
          {activities.map((item) => (
            <ScheduleNestedItem
              key={item.id}
              item={item}
              block={block}
              date={date}
              hidden={item.id === preview?.carriedId}
            >
              <ScheduleActivityCard activity={item} date={date} nested />
            </ScheduleNestedItem>
          ))}
          {incoming && (
            <ScheduleNestedItem item={incoming} block={block} date={date}>
              <SchedulePreviewItem item={incoming} />
            </ScheduleNestedItem>
          )}
        </>
      )}
      {incoming && incoming.completed === undefined && (
        <div aria-hidden="true" className={styles.sideStrip} />
      )}
    </ScheduleCard>
  );
}
