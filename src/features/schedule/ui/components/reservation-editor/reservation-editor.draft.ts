import type { ScheduleRange, ScheduleReservation } from "../../../application/schedule-range";
import { localParts, toInstant } from "../../schedule-format";
import {
  reservationParent,
  validateReservation,
  type ReservationIntent,
  type TimedActivity,
} from "../../schedule-intent";
import { instantInterval, instantMinute } from "../../schedule-minutes";

/** Value of the block field for a task outside every block. */
export const noBlock = "none";

export type ReservationDraft = {
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  blockId: string;
};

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

/** The same intent as the gesture, so that both save the same command. */
export function draftIntent(
  draft: ReservationDraft,
  reservation: ScheduleReservation,
  blocks: readonly TimedActivity[],
  range: ScheduleRange,
): ReservationIntent {
  return validateReservation(
    {
      kind: "reservation",
      reservation,
      parent: blocks.find((row) => row.id === draft.blockId),
      start: minuteOf(draft.startDate, draft.startTime),
      end: minuteOf(draft.endDate, draft.endTime),
    },
    range,
  );
}

/** An empty field is invalid, and the form stays editable. */
function minuteOf(date: string, time: string) {
  return date && time ? instantMinute(toInstant(date, time)) : NaN;
}
