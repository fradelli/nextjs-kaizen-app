"use client";
import { Button } from "@fradelli/ui/button";
import { useTranslations } from "next-intl";
import { FormActions } from "@/components/shared/form-actions/form-actions";
import type { ScheduleReservation } from "../../../../../application/schedule-range";
import { useIntervalText } from "../../../../hooks/use-interval-text";
import { isUnchanged } from "../../../../schedule-intent";
import { useScheduleWorkspace } from "../../../schedule-workspace/schedule-workspace.context";
import { useDraftIntent } from "../../hooks/use-draft-intent";

/** The new interval, when it is valid, and the buttons. A wrong field does not disable saving. */
export function ReservationEditorActions({
  reservation,
  online,
}: {
  reservation: ScheduleReservation;
  online: boolean;
}) {
  const { pending, setEditor, submit } = useScheduleWorkspace();
  const t = useTranslations("schedule");
  const intervalText = useIntervalText();
  const intent = useDraftIntent(reservation);
  return (
    <>
      {!intent.error && <p>{intervalText(intent)}</p>}
      <FormActions>
        <Button type="button" variant="ghost" disabled={pending} onClick={() => setEditor(null)}>
          {t("cancel")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          tone="danger"
          disabled={pending}
          onClick={() =>
            submit({
              kind: "remove_reservation",
              reservationId: reservation.id,
              expectedRevision: reservation.revision,
            })
          }
        >
          {t("unschedule")}
        </Button>
        <Button type="submit" tone="general" disabled={pending || !online || isUnchanged(intent)}>
          {t(pending ? "saving" : "save")}
        </Button>
      </FormActions>
    </>
  );
}
