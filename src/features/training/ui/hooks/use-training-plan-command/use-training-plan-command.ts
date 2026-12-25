"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { trainingPlanFailureMessageKey } from "@/features/training/ui/lib/training-plan-feedback";
import type { TrainingPlanManagementAction } from "@/features/training/ui/training-plan-action.types";

/**
 * Sends the fields to a plan action and refreshes the page once it worked; returns the message of a
 * failure, or `null`.
 */
export function useTrainingPlanCommand(
  action: TrainingPlanManagementAction,
): (fields: Readonly<Record<string, string>>) => Promise<string | null> {
  const t = useTranslations("plans");
  const router = useRouter();

  return async (fields) => {
    const formData = new FormData();
    for (const [name, value] of Object.entries(fields)) formData.set(name, value);
    const failure = trainingPlanFailureMessageKey(await action(formData));
    if (failure) return t(failure);
    router.refresh();
    return null;
  };
}
