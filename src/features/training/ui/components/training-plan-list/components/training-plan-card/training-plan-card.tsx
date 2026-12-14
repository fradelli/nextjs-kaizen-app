"use client";

import { Badge } from "@fradelli/ui/badge";
import { Dumbbell } from "lucide-react";
import { useTranslations } from "next-intl";

import { TrainingLinkCard } from "@/features/training/ui/components/training-link-card/training-link-card";
import { TrainingPlanRenameButton } from "@/features/training/ui/components/training-plan-rename-button/training-plan-rename-button";
import type { TrainingPlanCardProps } from "./training-plan-card.types";

/** One plan of the list: its name, active badge, and workout count; the pencil renames it. */
export function TrainingPlanCard({ plan, rename }: TrainingPlanCardProps) {
  const t = useTranslations("plans");

  return (
    <TrainingLinkCard
      href={`/plans/${encodeURIComponent(plan.id)}`}
      title={plan.name ?? t("unnamedPlan")}
      titleMuted={!plan.name}
      titleExtras={
        <>
          <TrainingPlanRenameButton plan={plan} action={rename} />
          {plan.active ? <Badge variant="success">{t("active")}</Badge> : null}
        </>
      }
      marker={<Dumbbell aria-hidden />}
      description={t("workoutCount", { count: plan.workoutCount })}
    />
  );
}
