import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import type { PlanDefinitionImportRepository } from "../application/import-versioned-plan-definitions.types";
import { PlanDefinitionImportError } from "../domain/plan-definition-import.error";
import type {
  PlanDefinitionSnapshot,
  PlanDefinitionImportEnvironment,
  PlanDefinitionImportReport,
} from "../domain/plan-definition-import.types";
import { persistPlanDefinitionSnapshot } from "./persist-plan-definition-snapshot";
export class PrismaPlanDefinitionImportRepository implements PlanDefinitionImportRepository {
  constructor(
    private readonly client: PrismaClient,
    /** Workspace that receives the training plans; it must exist before the import. */
    private readonly workspaceId: string,
    private readonly now: () => Date = () => new Date(),
    private readonly activeTrainingOnly = false,
  ) {}
  async persistSnapshot(
    snapshot: PlanDefinitionSnapshot,
    environment: PlanDefinitionImportEnvironment,
  ): Promise<PlanDefinitionImportReport> {
    if (this.activeTrainingOnly && environment !== "local") {
      throw new PlanDefinitionImportError("SOURCE_INVALID");
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.client.$transaction(
          (tx) =>
            persistPlanDefinitionSnapshot(
              tx,
              this.workspaceId,
              snapshot,
              environment,
              this.now,
              this.activeTrainingOnly,
            ),
          { isolationLevel: "Serializable", timeout: 60_000, maxWait: 10_000 },
        );
      } catch (error) {
        if (error instanceof PlanDefinitionImportError) throw error;
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2034" &&
          attempt < 2
        )
          continue;
        throw new PlanDefinitionImportError("IMPORT_UNAVAILABLE", { cause: error });
      }
    }
    throw new PlanDefinitionImportError("IMPORT_UNAVAILABLE");
  }
}
