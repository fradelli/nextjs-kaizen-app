import "server-only";
import type { ImportTransaction } from "./plan-definition-persistence.types";
import { throwSourceConflict } from "./plan-definition-persistence.utils";
import type { PlanDefinitionSnapshot } from "../domain/plan-definition-import.types";
import { findPlanDefinitionSource } from "../domain/plan-definition-source.utils";

/**
 * Activate the plan of the imported nutrition pointer when the workspace has no active nutrition
 * plan. The active plans are chosen in the app, so the import never replaces one and never
 * creates or changes a training activation. A plan deleted in the app stays hidden.
 */
export async function activateSelectedPlanDefinitions(
  tx: ImportTransaction,
  workspaceId: string,
  snapshot: PlanDefinitionSnapshot,
  versions: ReadonlyMap<string, string>,
  now: () => Date,
): Promise<number> {
  const pointer = findPlanDefinitionSource(snapshot.sources, "nutrition_pointer")!;
  const versionId = versions.get(pointer.document.active_plan_path as string);
  if (!versionId) throwSourceConflict();
  const existing = await tx.nutritionPlanActivation.findFirst({
    where: { workspaceId, supersededAt: null },
  });
  // A plan chosen or saved in the app stays active: the import only fills an empty choice.
  if (existing) return 0;
  const { planId } = await tx.nutritionPlanVersion.findUniqueOrThrow({
    where: { id: versionId },
    select: { planId: true },
  });
  const plan = await tx.nutritionPlan.findUnique({
    where: { workspaceId_planId: { workspaceId, planId } },
    select: { deletedAt: true },
  });
  if (plan?.deletedAt) return 0;
  const activatedAt = now();
  await tx.nutritionPlanActivation.create({
    data: { workspaceId, nutritionPlanVersionId: versionId, activatedAt },
  });
  // A plan never edited in the app shows the version its pointer activates.
  await tx.nutritionPlan.updateMany({
    where: { workspaceId, planId, revision: 0 },
    data: { currentVersionId: versionId, updatedAt: activatedAt },
  });
  return 1;
}
