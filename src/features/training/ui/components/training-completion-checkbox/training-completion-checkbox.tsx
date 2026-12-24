"use client";
import { Checkbox } from "@fradelli/ui/checkbox";
import { useTranslations } from "next-intl";
import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import { hasTrainingActivityStarted } from "@/features/training/domain/training-edit-window";
import type { TrainingCompletionCheckboxProps } from "./training-completion-checkbox.types";

/**
 * Marks an activity without a guided execution as done. Checking only asks for the record:
 * the box stays unchecked until the server saves it, and a saved record is not unchecked.
 */
export function TrainingCompletionCheckbox({
  ref,
  civilDate,
  activity,
  disabled = false,
  onRequestCompletion,
}: TrainingCompletionCheckboxProps) {
  const t = useTranslations("training");
  const completed = activity.status === "completed";
  const available = hasTrainingActivityStarted(civilDate, clockMinute(activity.plannedStartTime));
  const checkbox = (
    <Checkbox
      ref={ref}
      checked={completed}
      readOnly={completed}
      disabled={disabled || (!completed && !available)}
      aria-label={t(completed ? "completedNamedActivity" : "completeNamedActivity", {
        name: activity.name,
      })}
      onCheckedChange={(checked) => {
        if (checked && !completed && available) onRequestCompletion();
      }}
    />
  );
  if (completed || available) return checkbox;
  return <ControlTooltip label={t("completionNotYetAvailable")}>{checkbox}</ControlTooltip>;
}

function clockMinute(time: string | null): number | null {
  if (!time) return null;
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
