"use client";
import { useDraggable } from "@dnd-kit/react";
import { useScheduleInteraction } from "../schedule-interactions/schedule-interactions";
import { Button } from "@fradelli/ui/button";
import { Checkbox } from "@fradelli/ui/checkbox";
import { Card, CardTitle } from "@fradelli/ui/card";
import { useTranslations } from "next-intl";
import { useScheduleData, useScheduleEditorAction } from "../schedule-workspace/schedule-workspace";
import type {
  ScheduleActivity,
  ScheduleReservation,
} from "../schedule-workspace/schedule-workspace.types";
import { localParts, toInstant } from "../../schedule-format";
import { clipToDay, isInside } from "../../schedule-layout";
import { scheduleCardColors } from "./schedule-card.utils";
import type { PreviewItem } from "../../schedule-preview";
import { SchedulePreviewItem } from "../schedule-preview-card/schedule-preview-card";
import styles from "./schedule-card.module.css";

export function ScheduleCard({
  activity: originalActivity,
  reservation: originalReservation,
  date,
  nested = false,
  interval,
  insidePreview,
  carriedId,
}: {
  activity?: ScheduleActivity;
  reservation?: ScheduleReservation;
  date: string;
  nested?: boolean;
  /** Interval drawn while the activity is resized. */
  interval?: { startsAt: string; endsAt: string };
  /** Task or activity that a gesture would place inside this activity. */
  insidePreview?: PreviewItem;
  /** Linked activity hidden while a gesture carries it. */
  carriedId?: string;
}) {
  const s = useScheduleData();
  const activity = originalActivity
    ? (s.activitiesById.get(originalActivity.id) ?? originalActivity)
    : undefined;
  const reservation = originalReservation
    ? (s.reservationsById.get(originalReservation.id) ?? originalReservation)
    : undefined;
  const setEditor = useScheduleEditorAction();
  const interaction = useScheduleInteraction();
  const { ref, handleRef } = useDraggable({
    id: `activity:${activity?.id ?? reservation?.id}:${date}`,
    type: "activity",
    disabled: !activity?.startsAt || !activity?.endsAt || s.pending,
    data: { activity },
  });
  const t = useTranslations("schedule");
  const row = activity ?? reservation!;
  const midnight = Date.parse(toInstant(date, "00:00"));
  const elapsed = row.endsAt
    ? new Date(row.endsAt) < new Date()
    : date < localParts(new Date().toISOString()).date;
  const open = () => {
    if (interaction?.suppressClick.current) return;
    return activity
      ? setEditor({ kind: "activity", id: activity.id, date })
      : setEditor({
          kind: "reserve",
          id: reservation!.id,
        });
  };
  const inside = activity
    ? [
        ...(s.reservationsByParent.get(activity.id) ?? []),
        ...(s.activitiesByParent.get(activity.id) ?? []),
      ].filter((item) => isInside(item, activity))
    : [];
  const parentClip =
    activity?.startsAt && activity.endsAt
      ? clipToDay(
          date,
          interval?.startsAt ?? activity.startsAt,
          interval?.endsAt ?? activity.endsAt,
        )
      : null;
  return (
    <Card
      ref={activity?.startsAt && activity.endsAt ? ref : undefined}
      data-schedule-activity={activity?.id}
      size="sm"
      surface="solid"
      className={styles.card}
      style={scheduleCardColors(row.colorKey)}
      data-elapsed={elapsed || undefined}
    >
      <div className="flex h-full min-w-0">
        {reservation && (
          <div className="pl-1 pt-1">
            <Checkbox
              disabled={s.pending}
              checked={reservation.completed}
              aria-label={t("completeNamed", { name: row.title })}
              onCheckedChange={(completed) =>
                s.submit(
                  {
                    kind: "complete",
                    todoId: reservation.todoId,
                    expectedRevision: reservation.todoRevision,
                    completed,
                  },
                  false,
                )
              }
            />
          </div>
        )}
        <Button
          ref={activity?.startsAt && activity.endsAt ? handleRef : undefined}
          variant="ghost"
          className={styles.open}
          onClick={open}
          onKeyDown={(event) => {
            if (activity) interaction?.pressKey(event, activity);
          }}
        >
          {!nested && row.startsAt && (
            <span className={styles.time}>
              {localParts(interval?.startsAt ?? row.startsAt).time}
            </span>
          )}
          <CardTitle className={styles.title}>{row.title}</CardTitle>
        </Button>
      </div>
      {activity?.startsAt &&
        activity.endsAt &&
        interaction &&
        (["start", "end"] as const).map(
          (edge) =>
            // A segment owns only the real edges, not each midnight.
            (edge === "start"
              ? Date.parse(activity.startsAt!) >= midnight
              : Date.parse(activity.endsAt!) <= midnight + 86400000) && (
              <Button
                key={edge}
                variant="ghost"
                // The card itself resizes by keyboard, so the edges are not extra tab stops.
                tabIndex={-1}
                data-no-drag
                data-edge={edge}
                className={styles.resize}
                aria-label={t(edge === "start" ? "resizeStartNamed" : "resizeNamed", {
                  name: activity.title,
                })}
                disabled={interaction.disabled}
                onPointerDown={(event) => interaction.beginPointer(event, activity, edge)}
                onClick={open}
              />
            ),
        )}
      {parentClip &&
        [...inside, ...(insidePreview ? [insidePreview] : [])].map((item) => {
          const clipped = clipToDay(date, item.startsAt!, item.endsAt!);
          const duration = parentClip.end - parentClip.start;
          if (clipped.end <= clipped.start) return null;
          const previewed = item === insidePreview;
          return (
            <div
              key={previewed ? `${item.id}:preview` : item.id}
              className={styles.nested}
              style={{
                top: ((clipped.start - parentClip.start) / duration) * 100 + "%",
                height: ((clipped.end - clipped.start) / duration) * 100 + "%",
                // Stays mounted for the drag while the preview takes its place.
                opacity: !previewed && item.id === carriedId ? 0 : undefined,
              }}
            >
              {previewed ? (
                <SchedulePreviewItem item={insidePreview!} />
              ) : "linkedCount" in item ? (
                <ScheduleCard activity={item} date={date} nested />
              ) : (
                <ScheduleCard reservation={item as ScheduleReservation} date={date} nested />
              )}
            </div>
          );
        })}
      {insidePreview && insidePreview.completed === undefined && (
        <div aria-hidden="true" className={styles.sideStrip} />
      )}
    </Card>
  );
}
