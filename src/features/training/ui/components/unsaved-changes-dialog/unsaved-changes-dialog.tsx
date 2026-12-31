"use client";

import { useTranslations } from "next-intl";

import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import type { UnsavedChangesDialogProps } from "./unsaved-changes-dialog.types";

/** Asks what to do with unsaved changes before the person goes back. */
export function UnsavedChangesDialog({
  description,
  pending,
  onSave,
  onDiscard,
  onKeepEditing,
}: UnsavedChangesDialogProps) {
  const t = useTranslations("programEditor");
  return (
    <ConfirmDialog
      title={t("unsavedTitle")}
      description={description}
      confirmLabel={t("saveChanges")}
      pendingLabel={t("saving")}
      alternative={{ label: t("discardChanges"), onSelect: onDiscard }}
      cancelLabel={t("keepEditing")}
      pending={pending}
      onConfirm={onSave}
      onClose={onKeepEditing}
    />
  );
}
