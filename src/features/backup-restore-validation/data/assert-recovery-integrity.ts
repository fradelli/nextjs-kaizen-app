import "server-only";
import { readPlanDefinitionsFromGit } from "../../plan-definition-import/data/read-plan-definitions-from-git";
import { validatePlanDefinitionSnapshot } from "../../plan-definition-import/data/validate-plan-definition-snapshot";
import { validatePersistedData } from "../../persisted-data-integrity/application/validate-persisted-data";
import { readPersistedDefinitionSnapshot } from "../../persisted-data-integrity/data/prisma-persisted-data-reader";
import type { PrismaClient } from "@/generated/prisma/client";
import { BackupRestoreValidationError } from "../domain/backup-restore-validation.error";

export async function assertCanonicalRecoveryIntegrity(
  client: PrismaClient,
  repositoryRoot: string,
  commit: string,
): Promise<void> {
  const report = await validatePersistedData({
    readCanonicalSnapshot: () => readPlanDefinitionsFromGit(repositoryRoot, commit),
    readSnapshotAtCommit: (sourceCommit) =>
      readPlanDefinitionsFromGit(repositoryRoot, sourceCommit),
    validateCanonicalSnapshot: validatePlanDefinitionSnapshot,
    readPersistedSnapshot: () => readPersistedDefinitionSnapshot(client),
  });
  if (report.result !== "valid") throw new BackupRestoreValidationError("VALIDATION_FAILED");
}
