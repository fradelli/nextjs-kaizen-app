import "server-only";
import { importVersionedPlanDefinitions } from "../../plan-definition-import/application/import-versioned-plan-definitions";
import { PrismaPlanDefinitionImportRepository } from "../../plan-definition-import/data/prisma-plan-definition-import-repository";
import { readPlanDefinitionsFromGit } from "../../plan-definition-import/data/read-plan-definitions-from-git";
import { validatePlanDefinitionSnapshot } from "../../plan-definition-import/data/validate-plan-definition-snapshot";
import type { PlanDefinitionSnapshot } from "../../plan-definition-import/domain/plan-definition-import.types";
import {
  findPlanDefinitionSource,
  findPlanDefinitionSourceByPath,
} from "../../plan-definition-import/domain/plan-definition-source.utils";
import { PrismaTrainingPlanCatalogRepository } from "../../training/data/prisma-training-plan-catalog-repository";
import type { PrismaClient } from "@/generated/prisma/client";
import { BackupRestoreValidationError } from "../domain/backup-restore-validation.error";

export async function importCanonicalRecoverySource(
  client: PrismaClient,
  repositoryRoot: string,
): Promise<string> {
  const snapshot = await readPlanDefinitionsFromGit(repositoryRoot);
  // The import writes the training plans to a workspace that must already exist.
  const workspace = await client.workspace.create({ data: {} });
  await importVersionedPlanDefinitions(
    {
      readSnapshot: async () => snapshot,
      validateSnapshot: validatePlanDefinitionSnapshot,
      repository: new PrismaPlanDefinitionImportRepository(client, workspace.id),
    },
    "local",
  );
  await activateRecoveryTrainingPlan(client, workspace.id, snapshot);
  return snapshot.commit;
}

/**
 * The import no longer activates a training plan, because the person chooses it in the app. The
 * recovery source chooses the plan named by the training pointer through the same repository.
 */
async function activateRecoveryTrainingPlan(
  client: PrismaClient,
  workspaceId: string,
  snapshot: PlanDefinitionSnapshot,
): Promise<void> {
  const pointer = findPlanDefinitionSource(snapshot.sources, "training_pointer");
  const plan = pointer
    ? findPlanDefinitionSourceByPath(
        snapshot.sources,
        "training_plan",
        pointer.document.active_plan_path,
      )
    : undefined;
  if (!plan) throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
  const version = await client.trainingPlanVersion.findUnique({
    where: {
      workspaceId_planId_version: {
        workspaceId,
        planId: plan.document.plan_id,
        version: plan.document.version,
      },
    },
    select: { id: true },
  });
  if (!version) throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
  const result = await new PrismaTrainingPlanCatalogRepository(client).activateTrainingPlanVersion({
    workspaceId,
    planVersionId: version.id,
  });
  if (result.status !== "saved" && result.status !== "unchanged")
    throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
}
