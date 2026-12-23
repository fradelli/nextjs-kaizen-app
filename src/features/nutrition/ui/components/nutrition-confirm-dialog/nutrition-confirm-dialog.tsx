"use client";

import { Button } from "@fradelli/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@fradelli/ui/dialog";

import type { NutritionConfirmDialogProps } from "./nutrition-confirm-dialog.types";

/** A question before a step that loses typed content, or a notice with one button. */
export function NutritionConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onClose,
}: NutritionConfirmDialogProps) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription render={<div />}>{description}</DialogDescription>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {cancelLabel}
          </Button>
          {confirmLabel && onConfirm ? (
            <Button
              type="button"
              tone="general"
              onClick={() => {
                onConfirm();
                onClose();
              }}
            >
              {confirmLabel}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
