import { z } from "zod";
import type { ScheduleRange, ScheduleReservation } from "../../../application/schedule-range";
import { localParts, toInstant } from "../../schedule-format";
import {
  isTimed,
  reservationParent,
  validateReservation,
  type ReservationIntent,
  type TimedActivity,
} from "../../schedule-intent";
import { instantInterval, instantMinute } from "../../schedule-minutes";

/** Value of the block field for a task outside every block. */
export const noBlock = "none";

type Messages = Record<
  "invalidDate" | "endBeforeStart" | "outsideBlock" | "occupied" | "invalid",
  string
>;

export function reservationFormSchema(
  reservation: ScheduleReservation,
  range: ScheduleRange,
  messages: Messages,
) {
  return z
    .object({
      startDate: z.iso.date(messages.invalidDate),
      startTime: z.string(),
      endDate: z.iso.date(messages.invalidDate),
      endTime: z.string(),
      blockId: z.string(),
    })
    .superRefine((draft, context) => {
      const problem = intervalProblem(draft, reservation, range);
      if (problem)
        context.addIssue({
          code: "custom",
          path: [problem.field],
          message: messages[problem.message],
        });
    });
}
export type ReservationDraft = z.input<ReturnType<typeof reservationFormSchema>>;

/** Saved fields. A task drawn outside its block starts with no block, as it is shown. */
export function reservationDraft(
  reservation: ScheduleReservation,
  range: ScheduleRange,
): ReservationDraft {
  const start = localParts(reservation.startsAt);
  const end = localParts(reservation.endsAt);
  const block = reservationParent(reservation, instantInterval(reservation), range);
  return {
    startDate: start.date,
    startTime: start.time,
    endDate: end.date,
    endTime: end.time,
    blockId: block?.id ?? noBlock,
  };
}

/** Blocks that may receive a task: links have one level. */
export function receivingBlocks(range: ScheduleRange): TimedActivity[] {
  return range.activities.filter(isTimed).filter((row) => !row.parentActivityId);
}

/** The same intent as the gesture, so that both save the same command. */
export function draftIntent(
  draft: ReservationDraft,
  reservation: ScheduleReservation,
  range: ScheduleRange,
): ReservationIntent {
  return validateReservation(
    {
      kind: "reservation",
      reservation,
      parent: receivingBlocks(range).find((row) => row.id === draft.blockId),
      start: minuteOf(draft.startDate, draft.startTime),
      end: minuteOf(draft.endDate, draft.endTime),
    },
    range,
  );
}

/** The interval rules of the schedule, with the field that shows each one. */
function intervalProblem(
  draft: ReservationDraft,
  reservation: ScheduleReservation,
  range: ScheduleRange,
): { field: keyof ReservationDraft; message: keyof Messages } | null {
  const intent = draftIntent(draft, reservation, range);
  // A wrong date has its own error, and says nothing about the interval.
  if (!intent.error || Number.isNaN(intent.start) || Number.isNaN(intent.end)) return null;
  if (intent.error === "occupied") return { field: "blockId", message: "occupied" };
  if (intent.end <= intent.start) return { field: "endTime", message: "endBeforeStart" };
  if (intent.parent) return { field: "blockId", message: "outsideBlock" };
  return { field: "endTime", message: "invalid" };
}

/** An empty or half-typed date has no minute, and the form stays editable. */
function minuteOf(date: string, time: string) {
  return z.iso.date().safeParse(date).success ? instantMinute(toInstant(date, time)) : NaN;
}
