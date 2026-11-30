"use client";
import { Checkbox } from "@fradelli/ui/checkbox";
import { useTranslations } from "next-intl";
import { localParts } from "../../schedule-format";
import { ScheduleCard } from "../schedule-card/schedule-card";
import { isElapsed } from "../schedule-card/schedule-card.utils";
import { useScheduleInteraction } from "../schedule-interactions/schedule-interactions.context";
import {
  useScheduleData,
  useScheduleEditorAction,
} from "../schedule-workspace/schedule-workspace.context";
import type { ScheduleReservation } from "../../../application/schedule-range";

/** Scheduled task. Its checkbox is the one of the task. */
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
  const t = useTranslations("schedule");
  const reservation = index.reservations.get(snapshot.id) ?? snapshot;
  return (
    <ScheduleCard
      title={reservation.title}
      time={nested ? null : localParts(reservation.startsAt).time}
      colorKey={reservation.colorKey}
      elapsed={isElapsed(reservation, date)}
      onOpen={() => {
        if (!gesture?.suppressesClick()) setEditor({ kind: "reserve", id: reservation.id });
      }}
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
    />
  );
}
