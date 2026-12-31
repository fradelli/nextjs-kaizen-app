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
import { useRef } from "react";

import { ActionMessage } from "../action-message/action-message";
import { confirmDialogStyles } from "./confirm-dialog.styles";
import type { ConfirmDialogProps } from "./confirm-dialog.types";

/** A question before an action, always with the safe answer first and the action last. */
export function ConfirmDialog({
  title,
  description,
  children,
  confirmLabel,
  pendingLabel,
  cancelLabel,
  alternative,
  tone = "general",
  pending = false,
  error,
  form,
  restoreFocusRef,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const cancel = useRef<HTMLButtonElement>(null);
  const body = (
    <>
      <DialogTitle>{title}</DialogTitle>
      {description ? (
        <DialogDescription render={<div />} className={confirmDialogStyles.description}>
          {description}
        </DialogDescription>
      ) : null}
      {children}
      {error ? <ActionMessage tone="error">{error}</ActionMessage> : null}
      <DialogFooter className={alternative ? confirmDialogStyles.answers : undefined}>
        <Button ref={cancel} type="button" variant="outline" disabled={pending} onClick={onClose}>
          {cancelLabel}
        </Button>
        {alternative ? (
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={alternative.onSelect}
          >
            {alternative.label}
          </Button>
        ) : null}
        {confirmLabel ? (
          <PendingButton
            type={form ? "submit" : "button"}
            tone={tone}
            pending={pending}
            pendingLabel={pendingLabel ?? confirmLabel}
            onClick={form ? undefined : onConfirm}
          >
            {confirmLabel}
          </PendingButton>
        ) : null}
      </DialogFooter>
    </>
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        initialFocus={tone === "danger" ? cancel : undefined}
        finalFocus={restoreFocusRef}
        className={confirmDialogStyles.content}
      >
        {form ? (
          <form action={form.action} onSubmit={form.onSubmit} className={confirmDialogStyles.form}>
            {body}
          </form>
        ) : (
          body
        )}
      </DialogContent>
    </Dialog>
  );
}
