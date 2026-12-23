import { getTrainingPlan, type GetTrainingPlanDependencies } from "./get-training-plan";
import { listTrainingPlans } from "./list-training-plans";
import type { TrainingPlanDetailDto } from "./training-dto";

/**
 * The plan that Plans marks as active in the workspace, with its workouts, or `null` when it marks none. A plan
 * edited in the app shows its current composition; while an earlier composition of it holds the
 * activation, Plans does not mark it and its workouts cannot start, so it does not count as active.
 */
export async function getActiveTrainingPlan(
  dependencies: GetTrainingPlanDependencies,
): Promise<TrainingPlanDetailDto | null> {
  const plans = await listTrainingPlans(dependencies);
  const active = plans.find((plan) => plan.active);
  return active ? getTrainingPlan(dependencies, { planVersionId: active.id }) : null;
}
