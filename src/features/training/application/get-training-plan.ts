import type { TrainingEnvironment } from "../domain/training-day.types";
import { projectAvailablePublicTrainingPlan } from "./get-public-training-plan";
import { orderTrainingPlanSessionsForReading } from "./order-training-plan-sessions";
import type { TrainingPlanDetailDto } from "./training-dto";
import type { TrainingPlanCatalogRepository } from "./training-repository";

const planVersionIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type GetTrainingPlanDependencies = Readonly<{
  repository: TrainingPlanCatalogRepository;
  environment: TrainingEnvironment;
}>;

/** One plan version for reading, or `null` when the ID is malformed or unknown. */
export async function getTrainingPlan(
  dependencies: GetTrainingPlanDependencies,
  input: Readonly<{ planVersionId: string }>,
): Promise<TrainingPlanDetailDto | null> {
  if (!planVersionIdPattern.test(input.planVersionId)) return null;
  const found = await dependencies.repository.findTrainingPlanVersion(
    input.planVersionId,
    dependencies.environment,
  );
  if (!found) return null;
  const plan = projectAvailablePublicTrainingPlan(found.plan);
  return Object.freeze({
    id: found.plan.databaseId,
    planId: plan.planId,
    version: plan.version,
    active: found.active,
    sessions: Object.freeze(orderTrainingPlanSessionsForReading(plan.sessions)),
  });
}
