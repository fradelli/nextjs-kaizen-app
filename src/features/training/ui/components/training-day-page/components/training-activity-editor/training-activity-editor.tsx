"use client";
import { useCallback, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@fradelli/ui/button";
import { isTrainingAgendaDateEditable } from "@/features/training/domain/training-edit-window";
import { TrainingActivityEditorContent } from "../training-activity-editor-content/training-activity-editor-content";
import type { TrainingActivityEditorProps } from "./training-activity-editor.types";

export function TrainingActivityEditor(props: TrainingActivityEditorProps) {
  const { activity, civilDate, triggerLabel } = props;
  const t = useTranslations("training");
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [refreshing, startTransition] = useTransition();
  const router = useRouter();
  // Stable: an effect of the editor closes it when the activity changed elsewhere.
  const close = useCallback(() => setOpen(false), []);
  function committed(targetCivilDate: string) {
    close();
    startTransition(() => {
      if (targetCivilDate !== civilDate) router.push(`/workout?date=${targetCivilDate}`);
      else router.refresh();
    });
  }
  if (!isTrainingAgendaDateEditable(civilDate)) return null;
  const Icon = activity ? Pencil : Plus;
  return (
    <>
      <Button
        tone={activity ? undefined : "general"}
        ref={triggerRef}
        type="button"
        size={triggerLabel ? "sm" : "icon"}
        variant={activity ? "ghost" : "default"}
        aria-label={
          triggerLabel ??
          (activity ? t("editNamedActivity", { name: activity.name }) : t("addActivity"))
        }
        disabled={refreshing}
        aria-busy={refreshing || undefined}
        onClick={() => setOpen(true)}
      >
        {triggerLabel ?? <Icon size={activity ? 20 : 12} aria-hidden="true" focusable="false" />}
      </Button>
      {open ? (
        <TrainingActivityEditorContent
          {...props}
          triggerRef={triggerRef}
          onClose={close}
          onCommitted={committed}
        />
      ) : null}
    </>
  );
}
