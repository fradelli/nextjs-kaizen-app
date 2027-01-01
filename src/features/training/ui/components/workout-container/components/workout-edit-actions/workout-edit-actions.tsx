"use client";

import { Button } from "@fradelli/ui/button";
import { PendingButton } from "@fradelli/ui/pending-button";
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";

import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import type { WorkoutEditActionsProps } from "./workout-edit-actions.types";

/** The way in and out of the edit of a workout: edit, or save and cancel. */
export function WorkoutEditActions({
  edit,
  pending = false,
  disabled = false,
  finish,
  discard = null,
}: WorkoutEditActionsProps) {
  const t = useTranslations("workoutRun");
  const editing = edit?.editing ?? false;
  return (
    <>
      {editing ? null : finish}
      {/* One button for both, so the keyboard focus stays on it. */}
      {edit ? (
        <ControlTooltip label={t(editing ? "save" : "edit")}>
          <PendingButton
            type="button"
            variant={editing ? "default" : "ghost"}
            size={editing ? "default" : "icon"}
            aria-label={editing ? undefined : t("edit")}
            pending={pending}
            pendingLabel={t("saving")}
            disabled={disabled}
            onClick={editing ? edit.save : edit.start}
          >
            {editing ? t("save") : <Pencil aria-hidden />}
          </PendingButton>
        </ControlTooltip>
      ) : null}
      {edit && editing ? (
        <Button type="button" variant="outline" disabled={pending} onClick={edit.close}>
          {t("cancel")}
        </Button>
      ) : (
        discard
      )}
    </>
  );
}
