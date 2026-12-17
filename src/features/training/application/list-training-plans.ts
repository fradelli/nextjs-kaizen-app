import type {
  TrainingEnvironment,
  TrainingPlanSummarySnapshot,
} from "../domain/training-day.types";
import type { TrainingPlanListItemDto } from "./training-dto";
import type { TrainingPlanCatalogRepository } from "./training-repository";

export type ListTrainingPlansDependencies = Readonly<{
  repository: TrainingPlanCatalogRepository;
  environment: TrainingEnvironment;
  resolveWorkspace: () => Readonly<{ workspaceId: string }>;
}>;

/**
 * One entry per plan, shown through the composition it shows now: the active plan first, then the
 * newest plans.
 */
export async function listTrainingPlans(
  dependencies: ListTrainingPlansDependencies,
): Promise<readonly TrainingPlanListItemDto[]> {
  const { workspaceId } = dependencies.resolveWorkspace();
  const versions = await dependencies.repository.listTrainingPlans(
    dependencies.environment,
    workspaceId,
  );
  return Object.freeze(
    groupTrainingPlanVersions(versions)
      .map((group) => pickDisplayedVersion(group))
      .sort(compareTrainingPlansForList)
      .map((plan) =>
        Object.freeze({
          id: plan.databaseId,
          planId: plan.planId,
          name: plan.name,
          version: plan.version,
          workoutCount: plan.workoutCount,
          active: plan.active,
        }),
      ),
  );
}

/** Versions grouped by plan, each group sorted from the newest version. */
export function groupTrainingPlanVersions(
  versions: readonly TrainingPlanSummarySnapshot[],
): readonly (readonly TrainingPlanSummarySnapshot[])[] {
  const groups = new Map<string, TrainingPlanSummarySnapshot[]>();
  for (const version of versions) {
    const group = groups.get(version.planId) ?? [];
    group.push(version);
    groups.set(version.planId, group);
  }
  return [...groups.values()].map((group) => group.sort(compareVersionsFromNewest));
}

function pickDisplayedVersion(
  group: readonly TrainingPlanSummarySnapshot[],
): TrainingPlanSummarySnapshot {
  return pickShownTrainingPlanVersion(group)!;
}

/**
 * The composition a plan shows: the current one once the plan was saved in the app, otherwise
 * the active one, otherwise the newest. `versions` comes sorted from the newest.
 */
export function pickShownTrainingPlanVersion<
  Version extends Readonly<{ active: boolean; current: boolean }>,
>(versions: readonly Version[]): Version | undefined {
  return (
    versions.find((version) => version.current) ??
    versions.find((version) => version.active) ??
    versions[0]
  );
}

export function compareVersionsFromNewest(
  left: Readonly<{ version: string }>,
  right: Readonly<{ version: string }>,
): number {
  return right.version.localeCompare(left.version, undefined, { numeric: true });
}

function compareTrainingPlansForList(
  left: TrainingPlanSummarySnapshot,
  right: TrainingPlanSummarySnapshot,
): number {
  return (
    Number(right.active) - Number(left.active) ||
    right.planId.localeCompare(left.planId) ||
    compareVersionsFromNewest(left, right)
  );
}
