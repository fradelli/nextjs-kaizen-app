"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { ConfirmDialog } from "../confirm-dialog/confirm-dialog";
import type { PlanDeleteDialogProps } from "./plan-delete-dialog.types";

/** Asks before deleting a plan or a workout, and says what the history keeps. */
export function PlanDeleteDialog({
  name,
  note,
  remove,
  restoreFocusRef,
  onDeleted,
  onClose,
}: PlanDeleteDialogProps) {
  const t = useTranslations("planDeletion");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setPending(true);
    setError(null);
    try {
      const failure = await remove();
      if (failure === null) {
        onDeleted();
        return;
      }
      setError(failure);
    } catch {
      setError(t("failed"));
    }
    setPending(false);
  };

  return (
    <ConfirmDialog
      title={t("title", { name: name || t("unnamed") })}
      description={note}
      confirmLabel={t("confirm")}
      pendingLabel={t("confirming")}
      cancelLabel={t("cancel")}
      tone="danger"
      pending={pending}
      error={error}
      restoreFocusRef={restoreFocusRef}
      onConfirm={() => void confirm()}
      onClose={onClose}
    />
  );
}
