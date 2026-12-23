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
import { useState } from "react";

import type { NutritionPlanActivateDialogProps } from "./nutrition-plan-activate-dialog.types";

/** Confirms the plan that stops being active before activating another. */
export function NutritionPlanActivateDialog({
  plan,
  replacing,
  action,
  restoreFocusRef,
  onClose,
}: NutritionPlanActivateDialogProps) {
  const t = useTranslations("nutritionPlans");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = plan.name || t("unnamedPlan");

  const confirm = async () => {
    setPending(true);
    setError(null);
    try {
      const result = await action({ planVersionId: plan.planVersionId });
      if (result.status === "saved" || result.status === "unchanged") {
        router.refresh();
        onClose();
        return;
      }
      setError(
        result.status === "incomplete"
          ? t("incompleteDescription")
          : result.status === "not_found"
            ? t("notFound")
            : t("actionFailed"),
      );
    } catch {
      setError(t("actionFailed"));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent showCloseButton={false} finalFocus={restoreFocusRef} className="sm:max-w-md">
        <DialogTitle>{t("activateTitle", { name })}</DialogTitle>
        <DialogDescription>
          {replacing
            ? t("activateReplaces", { current: replacing.name || t("unnamedPlan") })
            : t("activateNoCurrent")}
        </DialogDescription>
        {error ? (
          <p className="fd-text-interface text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
            {t("cancel")}
          </Button>
          <PendingButton
            type="button"
            tone="start"
            pending={pending}
            pendingLabel={t("activating")}
            onClick={() => void confirm()}
          >
            {t("makeActive")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
