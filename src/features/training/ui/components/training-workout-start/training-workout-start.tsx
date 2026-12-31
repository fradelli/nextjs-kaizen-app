"use client";

import { Button } from "@fradelli/ui/button";
import { PendingButton } from "@fradelli/ui/pending-button";
import { Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { TrainingActionFeedback } from "@/features/training/ui/components/training-day-page/components/training-action-feedback/training-action-feedback";
import { createTrainingDraftId } from "@/features/training/ui/lib/training-draft-id";
import type { TrainingWorkoutStartState } from "@/features/training/ui/training-action.types";
import type { TrainingWorkoutStartProps } from "./training-workout-start.types";
import { trainingExecutorStartHref } from "./training-workout-start.utils";

/** Puts the workout on today's schedule and opens it already running, without a question. */
export function TrainingWorkoutStart({
  sessionId,
  scheduledStart,
  action,
}: TrainingWorkoutStartProps) {
  const t = useTranslations("plans");
  const tTraining = useTranslations("training");
  const router = useRouter();
  // A retry after a lost response repeats the key and gets the same workout.
  const [requestId] = useState(createTrainingDraftId);
  const [state, setState] = useState<TrainingWorkoutStartState>({ status: "idle" });
  const [pending, startTransition] = useTransition();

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

  function start() {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("sessionId", sessionId);
      formData.set("requestId", requestId);
      const result = await action(state, formData).catch(() => ({
        status: "invalid" as const,
        message: tTraining("saveUnconfirmed"),
      }));
      // The button stays busy until the workout opens.
      startTransition(() => {
        setState(result);
        if (result.status === "started")
          router.push(trainingExecutorStartHref(result.activityId, result.civilDate));
      });
    });
  }

  return (
    <>
      <PendingButton
        type="button"
        tone="start"
        pending={pending}
        pendingLabel={t("starting")}
        onClick={start}
      >
        <Play size={14} aria-hidden />
        {t("startWorkout")}
      </PendingButton>
      {state.status === "idle" || state.status === "started" ? null : (
        <TrainingActionFeedback state={state} pending={false} />
      )}
    </>
  );
}
