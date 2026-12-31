"use client";

import { Button } from "@fradelli/ui/button";
import { useTranslations } from "next-intl";

import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import type { WorkoutScopeDialogProps } from "./workout-scope-dialog.types";

/** Asks where the changes made during the workout apply; canceling goes back to the edit. */
export function WorkoutScopeDialog({ pending, onChoose, onClose }: WorkoutScopeDialogProps) {
  const t = useTranslations("workoutRun");
  return (
    <ConfirmDialog
      title={t("scopeTitle")}
      description={t("scopeQuestion")}
      cancelLabel={t("cancel")}
      pending={pending}
      onClose={onClose}
    >
      <div className="grid gap-2">
        <Button type="button" tone="general" disabled={pending} onClick={() => onChoose("today")}>
          {t("scopeToday")}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => onChoose("future")}
        >
          {t("scopeFuture")}
        </Button>
      </div>
    </ConfirmDialog>
  );
}
