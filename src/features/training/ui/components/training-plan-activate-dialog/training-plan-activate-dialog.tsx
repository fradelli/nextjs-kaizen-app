"use client";

import { Button } from "@fradelli/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@fradelli/ui/dialog";
import { PendingButton } from "@fradelli/ui/pending-button";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { trainingPlanFailureMessageKey } from "@/features/training/ui/lib/training-plan-feedback";
import { trainingPlanActivateDialogStyles } from "./training-plan-activate-dialog.styles";
import type { TrainingPlanActivateDialogProps } from "./training-plan-activate-dialog.types";

type ActivateState = Readonly<{ error: string | null }>;

export function TrainingPlanActivateDialog({
  plan,
  replacing,
  action,
  restoreFocusRef,
  onClose,
}: TrainingPlanActivateDialogProps) {
  const t = useTranslations("plans");
  const router = useRouter();
  const name = plan.name ?? t("unnamedPlan");
  const [state, formAction, pending] = useActionState(
    async (_previous: ActivateState, formData: FormData): Promise<ActivateState> => {
      try {
        const failure = trainingPlanFailureMessageKey(await action(formData));
        if (failure) return { error: t(failure) };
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
        <form action={formAction} className={trainingPlanActivateDialogStyles.form}>
          <DialogTitle>{t("activateTitle", { name })}</DialogTitle>
          <DialogDescription
            render={<div />}
            className={trainingPlanActivateDialogStyles.description}
          >
            <p>
              {replacing
                ? t("activateReplaces", { current: replacing.name ?? t("unnamedPlan") })
                : t("activateNoCurrent")}
            </p>
            <p>{t("activateHistory")}</p>
          </DialogDescription>
          <input type="hidden" name="planVersionId" value={plan.id} />
          {state.error ? (
            <p className={trainingPlanActivateDialogStyles.error} role="alert">
              {state.error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
              {t("cancel")}
            </Button>
            <PendingButton
              type="submit"
              tone="start"
              pending={pending}
              pendingLabel={t("activating")}
            >
              {t("makeActive")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
