"use client";

import { Button } from "@fradelli/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@fradelli/ui/dialog";
import { Field, FieldLabel } from "@fradelli/ui/field";
import { NativeSelect, NativeSelectOption } from "@fradelli/ui/native-select";
import { PendingButton } from "@fradelli/ui/pending-button";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";

import { TrainingActionFeedback } from "@/features/training/ui/components/training-day-page/components/training-action-feedback/training-action-feedback";
import { createTrainingDraftId } from "@/features/training/ui/lib/training-draft-id";
import type { TrainingWorkoutStartState } from "@/features/training/ui/training-action.types";
import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import { trainingExecutorStartHref } from "../../training-workout-start.utils";
import { trainingWorkoutStartDialogStyles } from "./training-workout-start-dialog.styles";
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
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent showCloseButton={false} finalFocus={restoreFocusRef} className="sm:max-w-md">
        <form action={formAction} className={trainingWorkoutStartDialogStyles.form}>
          <DialogTitle>
            {t("startDialogTitle", { name: formatTrainingDisplayText(sessionName) })}
          </DialogTitle>
          <DialogDescription>{t("startDialogDescription")}</DialogDescription>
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
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
              {t("cancel")}
            </Button>
            <PendingButton
              type="submit"
              tone="start"
              pending={pending}
              pendingLabel={t("starting")}
            >
              {t("start")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
