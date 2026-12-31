"use client";

import { useTranslations } from "next-intl";

import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { UnsavedChangesDialog } from "@/features/training/ui/components/unsaved-changes-dialog/unsaved-changes-dialog";
import { WorkoutScopeDialog } from "../workout-scope-dialog/workout-scope-dialog";
import type { WorkoutRunDialogsProps } from "./workout-run-dialogs.types";

/** The questions of an edit during the workout: where it applies, and what leaving loses. */
export function WorkoutRunDialogs({ edit, changes }: WorkoutRunDialogsProps) {
  const t = useTranslations("workoutRun");
  const tEditor = useTranslations("programEditor");
  return (
    <>
      {edit.asking && !changes.askingDependencies ? (
        <WorkoutScopeDialog
          pending={changes.saving}
          onChoose={changes.applyTo}
          onClose={edit.keepEditing}
        />
      ) : null}
      {changes.askingDependencies ? (
        <ConfirmDialog
          title={t("dependencyTitle")}
          description={t("dependencyDescription")}
          confirmLabel={t("dependencyConfirm")}
          cancelLabel={t("cancel")}
          pending={changes.saving}
          onConfirm={changes.applyWithDependencies}
          onClose={changes.cancelDependencies}
        />
      ) : null}
      {edit.leaving ? (
        <UnsavedChangesDialog
          description={tEditor("unsavedRun")}
          onSave={edit.saveAndLeave}
          onDiscard={edit.discardAndLeave}
          onKeepEditing={edit.keepEditing}
        />
      ) : null}
    </>
  );
}
