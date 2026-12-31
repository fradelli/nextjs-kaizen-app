import { useWatch } from "react-hook-form";
import type { ScheduleReservation } from "../../../../application/schedule-range";
import { useScheduleWorkspace } from "../../schedule-workspace/schedule-workspace.context";
import { draftIntent, type ReservationDraft } from "../reservation-editor.form";

/** The change that the fields describe now, with the rule it breaks. */
export function useDraftIntent(reservation: ScheduleReservation) {
  const { range } = useScheduleWorkspace();
  // Every field has a default value, so the watched values are complete.
  const draft = useWatch<ReservationDraft>() as ReservationDraft;
  return draftIntent(draft, reservation, range);
}
