import type { TrainingPlanManagementResult } from "./training-plan-management.types";
import type { TrainingPlanManagementRepository } from "./training-repository";

/** Longest plan or workout name; the database enforces the same limit. */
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
  const name = normalizeName(input.name);
  if (!name) return { status: "invalid", field: "name" };
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.renameTrainingPlan({
    workspaceId,
    planVersionId: input.planVersionId,
    name,
  });
}

/** Name the workout in every version of the plan, trimmed; an empty or too long name is rejected. */
export async function renameTrainingWorkout(
  dependencies: ManageTrainingPlansDependencies,
  input: Readonly<{ planVersionId: string; sessionId: string; name: string }>,
): Promise<TrainingPlanManagementResult> {
  if (!planVersionIdPattern.test(input.planVersionId))
    return { status: "invalid", field: "planVersionId" };
  if (!input.sessionId || input.sessionId.length > 200)
    return { status: "invalid", field: "sessionId" };
  const name = normalizeName(input.name);
  if (!name) return { status: "invalid", field: "name" };
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.renameTrainingWorkout({
    workspaceId,
    planVersionId: input.planVersionId,
    sessionId: input.sessionId,
    name,
  });
}

/** The name trimmed, with inner spaces collapsed; `null` when empty or too long. */
function normalizeName(value: string): string | null {
  const name = value.trim().replace(/\s+/g, " ");
  return name && name.length <= trainingPlanNameMaxLength ? name : null;
}

/**
 * Make the plan version the only active training plan of the workspace. Recorded workouts keep the version they
 * used, and future workouts already on the schedule stay until KZ-E06-T13 reconciles them.
 */
export async function activateTrainingPlan(
  dependencies: ManageTrainingPlansDependencies,
  input: Readonly<{ planVersionId: string }>,
): Promise<TrainingPlanManagementResult> {
  if (!planVersionIdPattern.test(input.planVersionId))
    return { status: "invalid", field: "planVersionId" };
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.activateTrainingPlanVersion({
    workspaceId,
    planVersionId: input.planVersionId,
  });
}

/** Save the order of the list and, with `activate`, make that version the main program, together. */
export async function orderTrainingPlans(
  dependencies: ManageTrainingPlansDependencies,
  input: Readonly<{ planIds: readonly string[]; activate: string | null }>,
): Promise<TrainingPlanManagementResult> {
  if (input.activate !== null && !planVersionIdPattern.test(input.activate))
    return { status: "invalid", field: "planVersionId" };
  if (new Set(input.planIds).size !== input.planIds.length) return { status: "invalid" };
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.orderTrainingPlans({ workspaceId, ...input });
}

/**
 * Delete the plan: it leaves the list, its address, and activation, and its versions stay for the
 * workouts, notes, and schedule entries that refer to them. The active plan is refused.
 */
export async function deleteTrainingPlan(
  dependencies: ManageTrainingPlansDependencies,
  input: Readonly<{ planVersionId: string }>,
): Promise<TrainingPlanManagementResult> {
  if (!planVersionIdPattern.test(input.planVersionId))
    return { status: "invalid", field: "planVersionId" };
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.deleteTrainingPlan({
    workspaceId,
    planVersionId: input.planVersionId,
  });
}
