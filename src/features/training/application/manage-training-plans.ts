import type { TrainingEnvironment } from "../domain/training-day.types";
import type { TrainingPlanManagementResult } from "./training-plan-management.types";
import type { TrainingPlanManagementRepository } from "./training-repository";

/** Longest plan name; the database enforces the same limit. */
export const trainingPlanNameMaxLength = 80;

const planVersionIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ManageTrainingPlansDependencies = Readonly<{
  repository: TrainingPlanManagementRepository;
  resolveWorkspace: () => Readonly<{ workspaceId: string }>;
}>;

/** Name every version of the plan, trimmed; an empty or too long name is rejected. */
export async function renameTrainingPlan(
  dependencies: ManageTrainingPlansDependencies,
  input: Readonly<{ planVersionId: string; name: string }>,
): Promise<TrainingPlanManagementResult> {
  if (!planVersionIdPattern.test(input.planVersionId))
    return { status: "invalid", field: "planVersionId" };
  const name = input.name.trim().replace(/\s+/g, " ");
  if (!name || name.length > trainingPlanNameMaxLength) return { status: "invalid", field: "name" };
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.renameTrainingPlan({
    workspaceId,
    planVersionId: input.planVersionId,
    name,
  });
}

/**
 * Make the plan version the only active training plan. Recorded workouts keep the version they
 * used, and future workouts already on the schedule stay until KZ-E06-T13 reconciles them.
 */
export async function activateTrainingPlan(
  dependencies: ManageTrainingPlansDependencies,
  input: Readonly<{ planVersionId: string; environment: TrainingEnvironment }>,
): Promise<TrainingPlanManagementResult> {
  if (!planVersionIdPattern.test(input.planVersionId))
    return { status: "invalid", field: "planVersionId" };
  return dependencies.repository.activateTrainingPlanVersion({
    environment: input.environment,
    planVersionId: input.planVersionId,
  });
}
