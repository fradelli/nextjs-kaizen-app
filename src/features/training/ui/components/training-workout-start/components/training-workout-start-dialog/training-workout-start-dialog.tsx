"use client";

import { Field, FieldLabel } from "@fradelli/ui/field";
import { NativeSelect, NativeSelectOption } from "@fradelli/ui/native-select";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { TrainingActionFeedback } from "@/features/training/ui/components/training-day-page/components/training-action-feedback/training-action-feedback";
import { createTrainingDraftId } from "@/features/training/ui/lib/training-draft-id";
import type { TrainingWorkoutStartState } from "@/features/training/ui/training-action.types";
import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import { trainingExecutorStartHref } from "../../training-workout-start.utils";
import type { TrainingWorkoutStartDialogProps } from "./training-workout-start-dialog.types";

const initialState: TrainingWorkoutStartState = { status: "idle" };

export function TrainingWorkoutStartDialog({
  sessionId,
  sessionName,
  warmups,
  suggestedWarmupId,
  action,
  restoreFocusRef,
  onClose,
}: TrainingWorkoutStartDialogProps) {
  const t = useTranslations("plans");
  const tTraining = useTranslations("training");
  const router = useRouter();
  // One key per opening: a retry after a lost response repeats it and gets the same workout.
  const [requestId] = useState(createTrainingDraftId);
  const [warmup, setWarmup] = useState(suggestedWarmupId ?? "none");
  const [state, formAction, pending] = useActionState(
    async (previous: TrainingWorkoutStartState, formData: FormData) => {
      try {
        const result = await action(previous, formData);
        if (result.status === "started") {
          router.push(trainingExecutorStartHref(result.activityId, result.civilDate));
          // The plan page stays mounted under the workout, so the dialog must not wait there.
          onClose();
        }
        return result;
      } catch {
        return { status: "invalid" as const, message: tTraining("saveUnconfirmed") };
      }
    },
    initialState,
  );
  const selectId = `training-workout-start-warmup-${sessionId}`;

  return (
    <ConfirmDialog
      title={t("startDialogTitle", { name: formatTrainingDisplayText(sessionName) })}
      description={t("startDialogDescription")}
      confirmLabel={t("start")}
      pendingLabel={t("starting")}
      cancelLabel={t("cancel")}
      tone="start"
      pending={pending}
      form={{ action: formAction }}
      restoreFocusRef={restoreFocusRef}
      onClose={onClose}
    >
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="requestId" value={requestId} />
      <Field>
        <FieldLabel htmlFor={selectId}>{t("warmupLabel")}</FieldLabel>
        <NativeSelect
          id={selectId}
          name="preparationSessionId"
          className="w-full"
          value={warmup}
          disabled={pending}
          onChange={(event) => setWarmup(event.target.value)}
        >
          {warmups.map((option) => (
            <NativeSelectOption key={option.sessionId} value={option.sessionId}>
              {option.sessionId === suggestedWarmupId
                ? t("suggestedWarmup", { name: formatTrainingDisplayText(option.name) })
                : formatTrainingDisplayText(option.name)}
            </NativeSelectOption>
          ))}
          <NativeSelectOption value="none">{t("noWarmup")}</NativeSelectOption>
        </NativeSelect>
      </Field>
      {state.status === "idle" || state.status === "started" ? null : (
        <TrainingActionFeedback state={state} pending={false} />
      )}
    </ConfirmDialog>
  );
}
