"use client";

import { Badge } from "@fradelli/ui/badge";
import { Dumbbell } from "lucide-react";
import { useTranslations } from "next-intl";

import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { TrainingLinkCard } from "@/features/training/ui/components/training-link-card/training-link-card";
import { useTrainingNameSave } from "@/features/training/ui/hooks/use-training-name-save/use-training-name-save";
import type { TrainingPlanCardProps } from "./training-plan-card.types";

/** One plan of the list: its name, active badge, and workout count; the pencil edits the name. */
export function TrainingPlanCard({ plan, rename }: TrainingPlanCardProps) {
  const t = useTranslations("plans");
  const saveName = useTrainingNameSave(rename, { planVersionId: plan.id });

  return (
    <TrainingLinkCard
      href={`/plans/${encodeURIComponent(plan.id)}`}
      title={plan.name}
      editTitle={{
        onSave: saveName,
        label: t("nameLabel"),
        editLabel: (name) => t("renamePlan", { name: name ?? t("unnamedPlan") }),
        placeholder: t("unnamedPlan"),
        maxLength: trainingPlanNameMaxLength,
      }}
      titleExtras={plan.active ? <Badge variant="success">{t("active")}</Badge> : null}
      marker={<Dumbbell aria-hidden />}
      description={t("workoutCount", { count: plan.workoutCount })}
    />
  );
}
