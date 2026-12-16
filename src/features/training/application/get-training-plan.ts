import type { TrainingEnvironment } from "../domain/training-day.types";
import { projectAvailablePublicTrainingPlan } from "./get-public-training-plan";
import { compareVersionsFromNewest } from "./list-training-plans";
import { orderTrainingPlanSessionsForReading } from "./order-training-plan-sessions";
import type { TrainingPlanDetailDto } from "./training-dto";
import type { TrainingPlanCatalogRepository } from "./training-repository";

const planVersionIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type GetTrainingPlanDependencies = Readonly<{
  repository: TrainingPlanCatalogRepository;
  environment: TrainingEnvironment;
  resolveWorkspace: () => Readonly<{ workspaceId: string }>;
}>;

/** One plan version for reading, or `null` when the ID is malformed or unknown. */
export async function getTrainingPlan(
  dependencies: GetTrainingPlanDependencies,
  input: Readonly<{ planVersionId: string }>,
): Promise<TrainingPlanDetailDto | null> {
  if (!planVersionIdPattern.test(input.planVersionId)) return null;
  const { workspaceId } = dependencies.resolveWorkspace();
  const found = await dependencies.repository.findTrainingPlanVersion(
    input.planVersionId,
    dependencies.environment,
    workspaceId,
  );
  if (!found) return null;
  const versions = await dependencies.repository.listTrainingPlans(
    dependencies.environment,
    workspaceId,
  );
  const plan = projectAvailablePublicTrainingPlan(found.plan);
  const active = versions.find((version) => version.active);
  const siblings = versions
    .filter((version) => version.planId === plan.planId)
    .sort(compareVersionsFromNewest);
  return Object.freeze({
    id: found.plan.databaseId,
    planId: plan.planId,
    name: siblings[0]?.name ?? null,
    version: plan.version,
    active: found.active,
    versions: Object.freeze(
      siblings.map((version) =>
        Object.freeze({
          id: version.databaseId,
          version: version.version,
          active: version.active,
          current: version.current,
        }),
      ),
    ),
    activePlan: active ? Object.freeze({ id: active.databaseId, name: active.name }) : null,
    sessions: Object.freeze(orderTrainingPlanSessionsForReading(plan.sessions)),
  });
}
