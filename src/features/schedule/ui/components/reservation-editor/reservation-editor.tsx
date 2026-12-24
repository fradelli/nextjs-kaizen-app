"use client";
import { useState, type FormEvent } from "react";
import { ActionMessage } from "@/components/shared/action-message/action-message";
import { Button } from "@fradelli/ui/button";
import { Input } from "@fradelli/ui/input";
import { useTranslations } from "next-intl";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";
import type { ScheduleReservation } from "../../../application/schedule-range";
import { useIntervalText } from "../../hooks/use-interval-text";
import { useOnline } from "../../hooks/use-online";
import { isTimed, isUnchanged } from "../../schedule-intent";
import { reservationCommand } from "../../schedule-intent-command";
import { ScheduleClock } from "../schedule-clock/schedule-clock";
import { ScheduleSelect } from "../schedule-select/schedule-select";
import {
  draftIntent,
  noBlock,
  reservationDraft,
  type ReservationDraft,
} from "./reservation-editor.draft";

/** Moves or resizes one scheduled task, without changing its block or its other reservations. */
export function ReservationEditor({ reservation }: { reservation: ScheduleReservation }) {
  const workspace = useScheduleWorkspace();
  const t = useTranslations("schedule");
  const online = useOnline();
  const intervalText = useIntervalText();
  const [draft, setDraft] = useState(() => reservationDraft(reservation, workspace.range));
  const change = (fields: Partial<ReservationDraft>) => setDraft({ ...draft, ...fields });
  const blocks = workspace.range.activities.filter(isTimed).filter((row) => !row.parentActivityId);
  const intent = draftIntent(draft, reservation, blocks, workspace.range);
  // Offline the fields stay editable and keep what was typed; only saving waits.
  const disabled = workspace.pending || !online;
  async function save(event: FormEvent) {
    event.preventDefault();
    if (disabled || intent.error || isUnchanged(intent)) return;
    const result = await workspace.saveMutation(reservationCommand(intent));
    if (result) workspace.setEditor(null);
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={save}>
      <p className="font-medium">{reservation.title}</p>
      {!online && <ActionMessage tone="neutral">{t("reservationOffline")}</ActionMessage>}
      <Input
        type="date"
        aria-label={t("startDate")}
        required
        value={draft.startDate}
        onChange={(event) => change({ startDate: event.target.value })}
      />
      <div className="grid grid-cols-2 gap-2">
        <ScheduleClock
          label={t("startTime")}
          value={draft.startTime}
          onChange={(startTime) => change({ startTime })}
        />
        <ScheduleClock
          label={t("endTime")}
          value={draft.endTime}
          onChange={(endTime) => change({ endTime })}
        />
      </div>
      <Input
        type="date"
        aria-label={t("endDate")}
        required
        value={draft.endDate}
        onChange={(event) => change({ endDate: event.target.value })}
      />
      <ScheduleSelect
        label={t("block")}
        value={draft.blockId}
        onChange={(blockId) => change({ blockId })}
        items={[
          { value: noBlock, label: t("noBlock") },
          ...blocks.map((row) => ({ value: row.id, label: row.title })),
        ]}
      />
      {intent.error ? (
        <ActionMessage tone="error">{t(`errors.${intent.error}`)}</ActionMessage>
      ) : (
        <p>{intervalText(intent)}</p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={workspace.pending}
          onClick={() => workspace.setEditor(null)}
        >
          {t("cancel")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          tone="danger"
          disabled={workspace.pending}
          onClick={() =>
            workspace.submit({
              kind: "remove_reservation",
              reservationId: reservation.id,
              expectedRevision: reservation.revision,
            })
          }
        >
          {t("unschedule")}
        </Button>
        <Button
          type="submit"
          tone="general"
          disabled={disabled || !!intent.error || isUnchanged(intent)}
        >
          {t(workspace.pending ? "saving" : "save")}
        </Button>
      </div>
    </form>
  );
}
