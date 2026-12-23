import "server-only";
import type { ImportTransaction } from "./plan-definition-persistence.types";
import { throwSourceConflict } from "./plan-definition-persistence.utils";
import type { PlanDefinitionSnapshot } from "../domain/plan-definition-import.types";
import { findPlanDefinitionSource } from "../domain/plan-definition-source.utils";

/**
 * Follow the imported nutrition pointer in the workspace that receives the import. The active
 * training plan is chosen in the app and lives only in the database, so the import never creates
 * or changes a training activation.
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
  if (existing?.nutritionPlanVersionId === versionId) return 0;
  const activatedAt = now();
  if (existing)
    await tx.nutritionPlanActivation.update({
      where: { id: existing.id },
      data: { supersededAt: activatedAt },
    });
  await tx.nutritionPlanActivation.create({
    data: { workspaceId, nutritionPlanVersionId: versionId, activatedAt },
  });
  // A plan never edited in the app shows the version its pointer activates.
  const { planId } = await tx.nutritionPlanVersion.findUniqueOrThrow({
    where: { id: versionId },
    select: { planId: true },
  });
  await tx.nutritionPlan.updateMany({
    where: { workspaceId, planId, revision: 0 },
    data: { currentVersionId: versionId, updatedAt: activatedAt },
  });
  return 1;
}
