"use client";

import { useTranslations } from "next-intl";

import { trainingPlanFailureMessageKey } from "@/features/training/ui/lib/training-plan-feedback";
import type { TrainingPlanManagementAction } from "@/features/training/ui/training-plan-action.types";

/** Makes a plan version active; returns the message of a failure, or `null` when it worked. */
export function useTrainingPlanActivation(
  action: TrainingPlanManagementAction,
): (planVersionId: string) => Promise<string | null> {
  const t = useTranslations("plans");

  return async (planVersionId) => {
    const formData = new FormData();
    formData.set("planVersionId", planVersionId);
    const failure = trainingPlanFailureMessageKey(await action(formData));
    return failure ? t(failure) : null;
  };
}
