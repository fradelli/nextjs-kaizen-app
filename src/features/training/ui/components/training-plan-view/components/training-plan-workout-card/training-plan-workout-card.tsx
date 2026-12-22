"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { MoreActionsMenu } from "@/components/shared/more-actions-menu/more-actions-menu";
import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { TrainingWorkoutCard } from "@/features/training/ui/components/training-workout-card/training-workout-card";
import { useTrainingNameSave } from "@/features/training/ui/hooks/use-training-name-save/use-training-name-save";
import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import { trainingPlanWorkoutHref } from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";
import type { TrainingPlanWorkoutCardProps } from "./training-plan-workout-card.types";

/** The workout card of the plan page: the pencil beside the name edits it in place. */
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
    <TrainingWorkoutCard
      href={trainingPlanWorkoutHref(planVersionId, session.sessionId, "plan")}
      session={session}
      marker={marker}
      editTitle={{
        onSave: saveName,
        label: t("workoutNameLabel"),
        editLabel: (value) => t("renamePlan", { name: value ?? "" }),
        maxLength: trainingPlanNameMaxLength,
      }}
      menu={
        // Removing workouts from a plan arrives with the plan editor of KZ-E06-T29.
        <MoreActionsMenu
          label={t("moreActions", { name: formatTrainingDisplayText(session.name) })}
          items={[
            {
              key: "delete",
              label: t("delete"),
              icon: <Trash2 aria-hidden />,
              destructive: true,
              unavailableHint: t("comingSoon"),
            },
          ]}
        />
      }
    />
  );
}
