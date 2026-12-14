"use client";

import { Clock, Flame, Layers } from "lucide-react";
import { useTranslations } from "next-intl";

import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { useTrainingNameSave } from "@/features/training/ui/hooks/use-training-name-save/use-training-name-save";
import { TrainingLinkCard } from "@/features/training/ui/components/training-link-card/training-link-card";
import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import type { TrainingPlanWorkoutCardProps } from "./training-plan-workout-card.types";

/**
 * One workout of the plan: its letter, name, exercise count, and planned duration. With `rename`,
 * the pencil beside the name edits it in place.
 */
export function TrainingPlanWorkoutCard({
  planVersionId,
  session,
  marker,
  rename,
}: TrainingPlanWorkoutCardProps) {
  const t = useTranslations("plans");
  const saveName = useTrainingNameSave(rename, {
    planVersionId,
    sessionId: session.sessionId,
  });

  return (
    <TrainingLinkCard
      href={`/plans/${encodeURIComponent(planVersionId)}/${encodeURIComponent(session.sessionId)}`}
      title={formatTrainingDisplayText(session.name)}
      editTitle={
        rename
          ? {
              onSave: saveName,
              label: t("workoutNameLabel"),
              editLabel: (name) => t("renamePlan", { name: name ?? "" }),
              maxLength: trainingPlanNameMaxLength,
            }
          : undefined
      }
      marker={marker ? <span aria-hidden>{marker}</span> : <Flame aria-hidden />}
      markerTone={marker ? "accent" : "neutral"}
      description={
        <>
          <span className="inline-flex items-center gap-1">
            <Layers aria-hidden />
            {t("exerciseCount", { count: session.exercises.length })}
          </span>
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-1">
            <Clock aria-hidden />
            <span className="sr-only">{t("plannedDurationLabel")}</span>
            {t("plannedDuration", { minutes: session.targetDurationMinutes })}
          </span>
        </>
      }
    />
  );
}
