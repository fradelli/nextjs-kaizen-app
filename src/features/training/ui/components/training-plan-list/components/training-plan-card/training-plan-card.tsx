"use client";

import { Badge } from "@fradelli/ui/badge";
import { Dumbbell, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { LinkCard } from "@/components/shared/link-card/link-card";
import { Marker } from "@/components/shared/marker/marker";
import { MoreActionsMenu } from "@/components/shared/more-actions-menu/more-actions-menu";
import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { useTrainingNameSave } from "@/features/training/ui/hooks/use-training-name-save/use-training-name-save";
import type { TrainingPlanCardProps } from "./training-plan-card.types";

/** One plan of the list: its name, active badge, and workout count; the pencil edits the name. */
export function TrainingPlanCard({ plan, rename }: TrainingPlanCardProps) {
  const t = useTranslations("plans");
  const saveName = useTrainingNameSave(rename, { planVersionId: plan.id });
  const name = plan.name ?? t("unnamedPlan");

  return (
    <LinkCard
      href={`/plans/${encodeURIComponent(plan.id)}`}
      title={plan.name}
      editTitle={{
        onSave: saveName,
        label: t("nameLabel"),
        editLabel: (value) => t("renamePlan", { name: value ?? t("unnamedPlan") }),
        placeholder: t("unnamedPlan"),
        maxLength: trainingPlanNameMaxLength,
      }}
      titleExtras={plan.active ? <Badge variant="success">{t("active")}</Badge> : null}
      marker={
        <Marker>
          <Dumbbell />
        </Marker>
      }
      description={t("workoutCount", { count: plan.workoutCount })}
      menu={
        // Deleting plans arrives with the plan editor of KZ-E06-T29.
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
