"use client";
import { useDraggable } from "@dnd-kit/react";
import { useHeld } from "@/lib/drag/use-held";
import { Checkbox } from "@fradelli/ui/checkbox";
import { useTranslations } from "next-intl";
import { useOnline } from "../../hooks/use-online";
import { localParts } from "../../schedule-format";
import { ScheduleCard } from "../schedule-card/schedule-card";
import { isElapsed } from "../schedule-card/schedule-card.utils";
import { useScheduleInteraction } from "../schedule-interactions/schedule-interactions.context";
import { ScheduleResizeEdges } from "../schedule-resize-edges/schedule-resize-edges";
import {
  useScheduleData,
  useScheduleEditorAction,
} from "../schedule-workspace/schedule-workspace.context";
import type { ScheduleReservation } from "../../../application/schedule-range";

/**
 * Scheduled task. Its checkbox is the one of the task. Dragging or resizing it changes only this
 * reservation; offline both wait, and the editor explains why.
 */
export function ScheduleReservationCard({
  reservation: snapshot,
  date,
  nested = false,
}: {
  reservation: ScheduleReservation;
  date: string;
  nested?: boolean;
}) {
  const { index, pending, submit } = useScheduleData();
  const setEditor = useScheduleEditorAction();
  const gesture = useScheduleInteraction();
  const online = useOnline();
  const t = useTranslations("schedule");
  const reservation = index.reservations.get(snapshot.id) ?? snapshot;
  const placeable = online && !pending;
  const { ref, handleRef, isDragSource } = useDraggable({
    id: `reservation:${reservation.id}:${date}`,
    type: "reservation",
    disabled: !placeable,
    data: { reservation },
  });
  const held = useHeld(isDragSource);
  const open = () => {
    if (!gesture?.suppressesClick()) setEditor({ kind: "reserve", id: reservation.id });
  };
  return (
    <ScheduleCard
      ref={ref}
      handleRef={handleRef}
      data-schedule-reservation={reservation.id}
      data-held={held}
      title={reservation.title}
      time={nested ? null : localParts(reservation.startsAt).time}
      colorKey={reservation.colorKey}
      elapsed={isElapsed(reservation, date)}
      onOpen={open}
      leading={
        <Checkbox
          disabled={pending}
          checked={reservation.completed}
          aria-label={t("completeNamed", { name: reservation.title })}
          onCheckedChange={(completed) =>
            submit(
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
      }
    >
      {gesture && (
        <ScheduleResizeEdges
          item={reservation}
          date={date}
          disabled={!placeable}
          onResize={(event, edge) => gesture.beginReservationResize(event, reservation, edge)}
          onOpen={open}
        />
      )}
    </ScheduleCard>
  );
}
