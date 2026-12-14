"use client";

import { Button } from "@fradelli/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@fradelli/ui/dialog";
import { Field, FieldError, FieldLabel } from "@fradelli/ui/field";
import { Input } from "@fradelli/ui/input";
import { PendingButton } from "@fradelli/ui/pending-button";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useActionState, useId } from "react";

import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { trainingPlanFailureMessageKey } from "@/features/training/ui/lib/training-plan-feedback";
import { trainingPlanRenameDialogStyles } from "./training-plan-rename-dialog.styles";
import type { TrainingPlanRenameDialogProps } from "./training-plan-rename-dialog.types";

type RenameState = Readonly<{ error: string | null }>;

export function TrainingPlanRenameDialog({
  plan,
  action,
  restoreFocusRef,
  onClose,
}: TrainingPlanRenameDialogProps) {
  const t = useTranslations("plans");
  const router = useRouter();
  const inputId = useId();
  const [state, formAction, pending] = useActionState(
    async (_previous: RenameState, formData: FormData): Promise<RenameState> => {
      try {
        const result = await action(formData);
        const failure = trainingPlanFailureMessageKey(result);
        if (failure) return { error: t(failure, { max: trainingPlanNameMaxLength }) };
        router.refresh();
        onClose();
        return { error: null };
      } catch {
        return { error: t("actionFailed") };
      }
    },
    { error: null },
  );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent showCloseButton={false} finalFocus={restoreFocusRef} className="sm:max-w-md">
        <form action={formAction} className={trainingPlanRenameDialogStyles.form}>
          <DialogTitle>{t("renameTitle")}</DialogTitle>
          <DialogDescription>{t("renameDescription", { planId: plan.planId })}</DialogDescription>
          <input type="hidden" name="planVersionId" value={plan.id} />
          <Field data-invalid={state.error ? true : undefined}>
            <FieldLabel htmlFor={inputId}>{t("nameLabel")}</FieldLabel>
            <Input
              id={inputId}
              name="name"
              defaultValue={plan.name ?? ""}
              maxLength={trainingPlanNameMaxLength}
              required
              autoFocus
              autoComplete="off"
              disabled={pending}
              aria-invalid={state.error ? true : undefined}
            />
            {state.error ? <FieldError>{state.error}</FieldError> : null}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
              {t("cancel")}
            </Button>
            <PendingButton type="submit" pending={pending} pendingLabel={t("saving")}>
              {t("save")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
