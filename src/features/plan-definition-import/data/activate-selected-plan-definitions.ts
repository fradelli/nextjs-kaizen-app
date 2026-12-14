import "server-only";
import type { ImportTransaction } from "./plan-definition-persistence.types";
import { throwSourceConflict } from "./plan-definition-persistence.utils";
import type {
  PlanDefinitionSnapshot,
  PlanDefinitionImportEnvironment,
} from "../domain/plan-definition-import.types";
import { findPlanDefinitionSource } from "../domain/plan-definition-source.utils";

/**
 * Follow the imported nutrition pointer. The active training plan is chosen in the app and lives
 * only in the database, so the import never creates or changes a training activation.
 */
export async function activateSelectedPlanDefinitions(
  tx: ImportTransaction,
  snapshot: PlanDefinitionSnapshot,
  environment: PlanDefinitionImportEnvironment,
  versions: ReadonlyMap<string, string>,
  batches: ReadonlyMap<string, string>,
  now: () => Date,
): Promise<number> {
  const pointer = findPlanDefinitionSource(snapshot.sources, "nutrition_pointer")!;
  const versionId = versions.get(pointer.document.active_plan_path as string);
  if (!versionId) throwSourceConflict();
  const existing = await tx.planActivation.findFirst({
    where: { domain: "nutrition", logicalEnvironment: environment, supersededAt: null },
  });
  if (existing?.nutritionPlanVersionId === versionId) return 0;
  const activatedAt = now();
  if (existing)
    await tx.planActivation.update({
      where: { id: existing.id },
      data: { supersededAt: activatedAt },
    });
  await tx.planActivation.create({
    data: {
      domain: "nutrition",
      logicalEnvironment: environment,
      pointerImportBatchId: batches.get(pointer.path)!,
      activatedAt,
      nutritionPlanVersionId: versionId,
    },
  });
  return 1;
}
