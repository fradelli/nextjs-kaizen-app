"use client";

import { Field, FieldLabel } from "@fradelli/ui/field";
import { NativeSelect, NativeSelectOption } from "@fradelli/ui/native-select";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import type { TrainingWarmupLinkDialogProps } from "./training-warmup-link-dialog.types";

/** Chooses the main workout a warm-up is suggested before, as the start dialog chooses a warm-up. */
export function TrainingWarmupLinkDialog({
  warmupName,
  workouts,
  link,
  restoreFocusRef,
  onClose,
}: TrainingWarmupLinkDialogProps) {
  const t = useTranslations("plans");
  const selectId = useId();
  const [workoutId, setWorkoutId] = useState(workouts[0]?.sessionId ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setPending(true);
    setError(null);
    try {
      const failure = await link(workoutId);
      if (failure === null) return onClose();
      setError(failure);
    } catch {
      setError(t("actionFailed"));
    }
    setPending(false);
  };

  return (
    <ConfirmDialog
      title={t("linkWarmupTitle", { name: formatTrainingDisplayText(warmupName) })}
      description={workouts.length ? t("linkWarmupDescription") : t("noMainWorkouts")}
      confirmLabel={workouts.length ? t("linkWarmupConfirm") : undefined}
      pendingLabel={t("linkWarmupConfirming")}
      cancelLabel={workouts.length ? t("cancel") : t("close")}
      pending={pending}
      error={error}
      restoreFocusRef={restoreFocusRef}
      onConfirm={() => void confirm()}
      onClose={onClose}
    >
      {workouts.length ? (
        <Field>
          <FieldLabel htmlFor={selectId}>{t("linkWarmupTarget")}</FieldLabel>
          <NativeSelect
            id={selectId}
            className="w-full"
            value={workoutId}
            disabled={pending}
            onChange={(event) => setWorkoutId(event.target.value)}
          >
            {workouts.map((workout) => (
              <NativeSelectOption key={workout.sessionId} value={workout.sessionId}>
                {formatTrainingDisplayText(workout.name)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      ) : null}
    </ConfirmDialog>
  );
}
