"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { trainingPlanFailureMessageKey } from "@/features/training/ui/lib/training-plan-feedback";
import type { TrainingPlanManagementAction } from "@/features/training/ui/training-plan-action.types";
import type { TrainingNameSave, TrainingNameTarget } from "./use-training-name-save.types";

/** Saves the name of one plan or workout, known when the component renders. */
export function useTrainingNameSave(
  action: TrainingPlanManagementAction | undefined,
  target: TrainingNameTarget,
): TrainingNameSave {
  const save = useTrainingNameSaver(action);
  return (name) => save(target, name);
}

/**
 * Saves a plan or workout name through its rename action and refreshes the page once saved.
 * Without an action, nothing can be renamed and saving reports a failure.
 */
export function useTrainingNameSaver(
  action: TrainingPlanManagementAction | undefined,
): (target: TrainingNameTarget, name: string) => Promise<string | null> {
  const t = useTranslations("plans");
  const router = useRouter();

  return async (target, name) => {
    const formData = new FormData();
    formData.set("planVersionId", target.planVersionId);
    if (target.sessionId !== undefined) formData.set("sessionId", target.sessionId);
    formData.set("name", name);
    let failure: ReturnType<typeof trainingPlanFailureMessageKey>;
    try {
      failure = action ? trainingPlanFailureMessageKey(await action(formData)) : "actionFailed";
    } catch {
      failure = "actionFailed";
    }
    if (failure) return t(failure, { max: trainingPlanNameMaxLength });
    router.refresh();
    return null;
  };
}
