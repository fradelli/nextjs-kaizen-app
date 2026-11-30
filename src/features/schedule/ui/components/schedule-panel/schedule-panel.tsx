"use client";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Dialog, DialogContent, DialogTitle } from "@fradelli/ui/dialog";
import { useMobileViewport } from "@/lib/viewport/use-mobile-viewport";

export function SchedulePanel({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const mobile = useMobileViewport();
  // The page has one place for side panels, which the workout editor also uses.
  const [target] = useState(() => document.getElementById("schedule-editor-panel"));
  if (mobile)
    return (
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="top-auto bottom-0 left-0 max-w-none max-h-[85dvh] translate-x-0 translate-y-0 rounded-b-none overflow-y-auto"
        >
          <DialogTitle className="sr-only">{title}</DialogTitle>
          {children}
        </DialogContent>
      </Dialog>
    );
  return target
    ? createPortal(
        <aside
          aria-label={title}
          className="h-full min-w-0 overflow-y-auto bg-background px-3 pt-4 pb-3 text-xs"
        >
          {children}
        </aside>,
        target,
      )
    : null;
}
