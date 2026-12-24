"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { ConfirmDialog } from "../confirm-dialog/confirm-dialog";
import type { PlanActivateDialogProps } from "./plan-activate-dialog.types";

/** Names the plan that stops being active before making another one active. */
export function PlanActivateDialog({
  plan,
  replacing,
  note,
  activate,
  restoreFocusRef,
  onClose,
}: PlanActivateDialogProps) {
  const t = useTranslations("planActivation");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setPending(true);
    setError(null);
    try {
      const failure = await activate();
      if (failure === null) {
        router.refresh();
        onClose();
        return;
      }
      setError(failure);
    } catch {
      setError(t("failed"));
    } finally {
      setPending(false);
    }
  };

  return (
    <ConfirmDialog
      title={t("title", { name: plan.name || t("unnamedPlan") })}
      description={
        <>
          <p>
            {replacing
              ? t("replaces", { current: replacing.name || t("unnamedPlan") })
              : t("noCurrent")}
          </p>
          {note ? <p>{note}</p> : null}
        </>
      }
      confirmLabel={t("confirm")}
      pendingLabel={t("confirming")}
      cancelLabel={t("cancel")}
      tone="start"
      pending={pending}
      error={error}
      restoreFocusRef={restoreFocusRef}
      onConfirm={() => void confirm()}
      onClose={onClose}
    />
  );
}
