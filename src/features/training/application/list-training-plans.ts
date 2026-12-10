import type {
  TrainingEnvironment,
  TrainingPlanSummarySnapshot,
} from "../domain/training-day.types";
import type { TrainingPlanListItemDto } from "./training-dto";
import type { TrainingPlanCatalogRepository } from "./training-repository";

export type ListTrainingPlansDependencies = Readonly<{
  repository: TrainingPlanCatalogRepository;
  environment: TrainingEnvironment;
}>;

/** Every plan version of the workspace: the active one first, then the newest plans. */
export async function listTrainingPlans(
  dependencies: ListTrainingPlansDependencies,
): Promise<readonly TrainingPlanListItemDto[]> {
  const plans = await dependencies.repository.listTrainingPlans(dependencies.environment);
  return Object.freeze(
    [...plans].sort(compareTrainingPlansForList).map((plan) =>
      Object.freeze({
        id: plan.databaseId,
        planId: plan.planId,
        version: plan.version,
        workoutCount: plan.workoutCount,
        active: plan.active,
      }),
    ),
  );
}

function compareTrainingPlansForList(
  left: TrainingPlanSummarySnapshot,
  right: TrainingPlanSummarySnapshot,
): number {
  return (
    Number(right.active) - Number(left.active) ||
    right.planId.localeCompare(left.planId) ||
    right.version.localeCompare(left.version, undefined, { numeric: true })
  );
}
