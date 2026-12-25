import type { TrainingPlanComposition } from "../domain/training-plan-composition.types";
import {
  getTrainingPlanComposition,
  saveTrainingPlan,
  type TrainingPlanCompositionDependencies,
} from "./save-training-plan";
import type { TrainingPlanManagementResult } from "./training-plan-management.types";

/**
 * Delete a workout or a warm-up from the plan. The plan gets a new composition through the plan
 * save, so the active plan refuses it like any edit, and earlier compositions stay for the
 * workouts recorded with them.
 */
export function deleteTrainingWorkout(
  dependencies: TrainingPlanCompositionDependencies,
  input: Readonly<{ planVersionId: string; sessionId: string; idempotencyKey: string }>,
): Promise<TrainingPlanManagementResult> {
  return editComposition(dependencies, input, (composition) => {
    if (!composition.workouts.some((workout) => workout.id === input.sessionId)) return null;
    return {
      ...composition,
      workouts: composition.workouts
        .filter((workout) => workout.id !== input.sessionId)
        // A main workout no longer suggests a warm-up that is gone.
        .map((workout) => ({
          ...workout,
          preparationIds: workout.preparationIds.filter((id) => id !== input.sessionId),
        })),
    };
  });
}

/**
 * Suggest the warm-up before a main workout of the same plan. Starting a workout suggests its
 * first warm-up, so the linked one goes first and the others stay after it.
 */
export function linkTrainingWarmup(
  dependencies: TrainingPlanCompositionDependencies,
  input: Readonly<{
    planVersionId: string;
    sessionId: string;
    workoutId: string;
    idempotencyKey: string;
  }>,
): Promise<TrainingPlanManagementResult> {
  return editComposition(dependencies, input, (composition) => {
    const warmup = composition.workouts.find((workout) => workout.id === input.sessionId);
    const target = composition.workouts.find((workout) => workout.id === input.workoutId);
    if (warmup?.role !== "preparation" || target?.role !== "main") return null;
    if (target.preparationIds[0] === warmup.id) return "unchanged";
    return {
      ...composition,
      workouts: composition.workouts.map((workout) =>
        workout.id === target.id
          ? {
              ...workout,
              preparationIds: [
                warmup.id,
                ...workout.preparationIds.filter((id) => id !== warmup.id),
              ],
            }
          : workout,
      ),
    };
  });
}

async function editComposition(
  dependencies: TrainingPlanCompositionDependencies,
  input: Readonly<{ planVersionId: string; idempotencyKey: string }>,
  change: (composition: TrainingPlanComposition) => TrainingPlanComposition | "unchanged" | null,
): Promise<TrainingPlanManagementResult> {
  const current = await getTrainingPlanComposition(dependencies, input);
  if (!current) return { status: "not_found" };
  if (current.active) return { status: "active_plan" };
  const next = change(current.composition);
  if (next === null) return { status: "not_found" };
  if (next === "unchanged") return { status: "unchanged" };
  const result = await saveTrainingPlan(dependencies, {
    planId: current.planId,
    expectedRevision: current.revision,
    idempotencyKey: input.idempotencyKey,
    composition: next,
    // The name is not part of this edit: an imported plan without one keeps none.
    allowUnnamed: true,
  });
  switch (result.status) {
    case "saved":
    case "not_found":
    case "active_plan":
      return { status: result.status };
    case "invalid":
      return { status: "invalid" };
    default:
      return { status: "conflict" };
  }
}
