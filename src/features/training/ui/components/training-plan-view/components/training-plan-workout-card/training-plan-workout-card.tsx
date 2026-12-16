"use client";

import { Clock, Flame, Layers, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { LinkCard } from "@/components/shared/link-card/link-card";
import { Marker } from "@/components/shared/marker/marker";
import { MetaList } from "@/components/shared/meta-list/meta-list";
import { MoreActionsMenu } from "@/components/shared/more-actions-menu/more-actions-menu";
import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { useTrainingNameSave } from "@/features/training/ui/hooks/use-training-name-save/use-training-name-save";
import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import type { TrainingPlanWorkoutCardProps } from "./training-plan-workout-card.types";

/**
 * One workout or warm-up of the plan: its letter or flame, name, exercise count, and planned
 * duration. The pencil beside the name edits it in place.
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
  const name = formatTrainingDisplayText(session.name);

  return (
    <LinkCard
      href={`/plans/${encodeURIComponent(planVersionId)}/${encodeURIComponent(session.sessionId)}`}
      title={name}
      editTitle={{
        onSave: saveName,
        label: t("workoutNameLabel"),
        editLabel: (value) => t("renamePlan", { name: value ?? "" }),
        maxLength: trainingPlanNameMaxLength,
      }}
      marker={
        marker ? (
          <Marker>{marker}</Marker>
        ) : (
          <Marker tone="neutral">
            <Flame />
          </Marker>
        )
      }
      description={
        <MetaList
          items={[
            {
              key: "exercises",
              icon: <Layers aria-hidden />,
              value: t("exerciseCount", { count: session.exercises.length }),
            },
            {
              key: "duration",
              icon: <Clock aria-hidden />,
              srLabel: t("plannedDurationLabel"),
              value: t("plannedDuration", { minutes: session.targetDurationMinutes }),
            },
          ]}
        />
      }
      menu={
        // Removing workouts from a plan arrives with the plan editor of KZ-E06-T29.
        <MoreActionsMenu
          label={t("moreActions", { name })}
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
