"use client";
import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { FormProvider, useForm } from "react-hook-form";
import { ActionMessage } from "@/components/shared/action-message/action-message";
import { FormErrorSummary } from "@/components/shared/form-error-summary/form-error-summary";
import type { ScheduleReservation } from "../../../../../application/schedule-range";
import { useOnline } from "../../../../hooks/use-online";
import { useRefusedSave } from "../../../../hooks/use-refused-save";
import { isUnchanged } from "../../../../schedule-intent";
import { reservationCommand } from "../../../../schedule-intent-command";
import { useScheduleWorkspace } from "../../../schedule-workspace/schedule-workspace.context";
import {
  draftIntent,
  receivingBlocks,
  reservationDraft,
  reservationFormSchema,
  type ReservationDraft,
} from "../../reservation-editor.form";
import { ReservationEditorActions } from "../reservation-editor-actions/reservation-editor-actions";
import { ReservationEditorFields } from "../reservation-editor-fields/reservation-editor-fields";

export function ReservationForm({
  reservation,
  keepTyped,
}: {
  reservation: ScheduleReservation;
  /** Says whether a new version of the task leaves the typed values in place. */
  keepTyped: (keepsTyped: boolean) => void;
}) {
  const { pending, range, saveMutation, setEditor } = useScheduleWorkspace();
  const t = useTranslations("schedule");
  const online = useOnline();
  const schema = useMemo(
    () =>
      reservationFormSchema(reservation, range, {
        invalidDate: t("errors.invalidDate"),
        endBeforeStart: t("errors.endBeforeStart"),
        outsideBlock: t("errors.outsideBlock"),
        occupied: t("errors.occupied"),
        invalid: t("errors.invalid"),
      }),
    [reservation, range, t],
  );
  const methods = useForm<ReservationDraft>({
    mode: "onTouched",
    resolver: zodResolver(schema),
    defaultValues: reservationDraft(reservation, range),
  });
  const showRefusal = useRefusedSave(methods);
  async function save(draft: ReservationDraft) {
    const intent = draftIntent(draft, reservation, range);
    // Offline the fields stay editable and keep what was typed; only saving waits.
    if (pending || !online || isUnchanged(intent)) return;
    keepTyped(false);
    const result = await saveMutation(reservationCommand(intent), {
      onRefused: (refusal) => {
        if (refusal.error === "conflict") keepTyped(true);
        showRefusal(refusal);
      },
    });
    if (result) setEditor(null);
  }
  return (
    <FormProvider {...methods}>
      <form noValidate className="flex flex-col gap-3" onSubmit={methods.handleSubmit(save)}>
        <p className="font-medium">{reservation.title}</p>
        {!online && <ActionMessage tone="neutral">{t("reservationOffline")}</ActionMessage>}
        <FormErrorSummary<ReservationDraft>
          fields={[
            { name: "startDate", label: t("startDate") },
            { name: "startTime", label: t("startTime") },
            { name: "endTime", label: t("endTime") },
            { name: "endDate", label: t("endDate") },
            { name: "blockId", label: t("block") },
          ]}
        />
        <ReservationEditorFields blocks={receivingBlocks(range)} />
        <ReservationEditorActions reservation={reservation} online={online} />
      </form>
    </FormProvider>
  );
}
