"use client";

import { Dumbbell } from "lucide-react";
import { useTranslations } from "next-intl";

import { PlanList } from "@/components/shared/plan-list/plan-list";
import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { useTrainingNameSaver } from "@/features/training/ui/hooks/use-training-name-save/use-training-name-save";
import { useTrainingPlanCommand } from "@/features/training/ui/hooks/use-training-plan-command/use-training-plan-command";
import { useTrainingPlanActivation } from "@/features/training/ui/hooks/use-training-plan-activation/use-training-plan-activation";
import type { TrainingPlanListProps } from "./training-plan-list.types";

/** The training plans of the workspace. */
export function TrainingPlanList({ plans, actions }: TrainingPlanListProps) {
  const t = useTranslations("plans");
  const saveName = useTrainingNameSaver(actions.rename);
  const activate = useTrainingPlanActivation(actions.activate);
  const remove = useTrainingPlanCommand(actions.remove);

  return (
    <PlanList
      domain="training"
      title={t("title")}
      listLabel={t("listLabel")}
      emptyTitle={t("emptyTitle")}
      emptyDescription={t("emptyDescription")}
      icon={<Dumbbell />}
      plans={plans.map((plan) => ({
        planId: plan.planId,
        planVersionId: plan.id,
        name: plan.name,
        active: plan.active,
        href: `/programs/${encodeURIComponent(plan.id)}`,
        summary: t("workoutCount", { count: plan.workoutCount }),
      }))}
      // Creating training plans arrives with the editor of KZ-E06-T31.
      nameMaxLength={trainingPlanNameMaxLength}
      rename={(plan, name) => saveName({ planVersionId: plan.planVersionId }, name)}
      activate={(plan) => activate(plan.planVersionId)}
      activationNote={t("activateHistory")}
      remove={(plan) => remove({ planVersionId: plan.planVersionId })}
      deletionNote={t("deleteHistory")}
    />
  );
}
