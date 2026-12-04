"use client";

import { Button } from "@fradelli/ui/button";
import { Play } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { TrainingWorkoutStartDialog } from "./components/training-workout-start-dialog/training-workout-start-dialog";
import type { TrainingWorkoutStartProps } from "./training-workout-start.types";
import { trainingExecutorStartHref } from "./training-workout-start.utils";

export function TrainingWorkoutStart({
  sessionId,
  sessionName,
  scheduledStart,
  warmups,
  suggestedWarmupId,
  action,
}: TrainingWorkoutStartProps) {
  const t = useTranslations("plans");
  const [dialogOpen, setDialogOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  if (scheduledStart) {
    return (
      <Button asChild tone="start">
        <Link href={trainingExecutorStartHref(scheduledStart.activityId, scheduledStart.civilDate)}>
          <Play size={14} aria-hidden />
          {t("startWorkout")}
        </Link>
      </Button>
    );
  }

  return (
    <>
      <Button
        ref={trigger}
        type="button"
        tone="start"
        aria-haspopup="dialog"
        onClick={() => setDialogOpen(true)}
      >
        <Play size={14} aria-hidden />
        {t("startWorkout")}
      </Button>
      {dialogOpen ? (
        <TrainingWorkoutStartDialog
          sessionId={sessionId}
          sessionName={sessionName}
          warmups={warmups}
          suggestedWarmupId={suggestedWarmupId}
          action={action}
          restoreFocusRef={trigger}
          onClose={() => setDialogOpen(false)}
        />
      ) : null}
    </>
  );
}
