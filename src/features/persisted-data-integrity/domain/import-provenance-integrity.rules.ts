import type { PlanDefinitionSnapshot } from "../../plan-definition-import/domain/plan-definition-import.types";
import type { PersistedDefinitionSnapshot, IntegrityIssue } from "./persisted-data-integrity.types";
import { compareDefinitionFields, findSourceBatch } from "./definition-parity.utils";

export function validateImportProvenance(
  source: PlanDefinitionSnapshot,
  persisted: PersistedDefinitionSnapshot,
  issues: IntegrityIssue[],
): void {
  for (const definition of source.sources) {
    const batch = findSourceBatch(persisted.batches, definition.path, definition.sha256);
    compareDefinitionFields(
      batch,
      {
        sourceKind: definition.kind,
        sourceSchemaVersion: definition.schemaVersion,
        sourceDocument: definition.document,
        result: "completed",
        errorCode: null,
      },
      definition.path,
      "batches",
      issues,
    );
    if (
      batch &&
      (typeof batch.finishedAt !== "string" ||
        !Number.isFinite(Date.parse(batch.finishedAt)) ||
        typeof batch.applicationCommit !== "string" ||
        !/^[0-9a-f]{40}$/.test(batch.applicationCommit))
    )
      issues.push({
        code: "FIELD_MISMATCH",
        sourcePath: definition.path,
        entity: "batches",
        field: "completionProvenance",
      });
  }
  validateTrainingActivations(persisted, issues);
  validateNutritionActivations(persisted, issues);
}

/**
 * At most one current nutrition activation per workspace, of a version the workspace owns. Any
 * version counts, imported or written in the workspace, so a plan chosen there is not a mismatch.
 */
function validateNutritionActivations(
  persisted: PersistedDefinitionSnapshot,
  issues: IntegrityIssue[],
): void {
  const current = persisted.nutritionActivations.filter((entry) => entry.supersededAt === null);
  const workspaces = new Set(current.map((entry) => entry.workspaceId));
  const valid =
    workspaces.size === current.length &&
    current.every((entry) =>
      persisted.nutritionPlans.some(
        (version) =>
          version.id === entry.nutritionPlanVersionId && version.workspaceId === entry.workspaceId,
      ),
    );
  if (!valid)
    issues.push({
      code: "ACTIVE_PLAN_MISMATCH",
      sourcePath: "data/nutrition/active.json",
      entity: "nutritionActivations",
      field: "selectedVersion",
    });
}

/** At most one current training activation per workspace, of an imported version it owns. */
function validateTrainingActivations(
  persisted: PersistedDefinitionSnapshot,
  issues: IntegrityIssue[],
): void {
  const current = persisted.trainingActivations.filter((entry) => entry.supersededAt === null);
  const workspaces = new Set(current.map((entry) => entry.workspaceId));
  const valid =
    workspaces.size === current.length &&
    current.every((entry) =>
      persisted.trainingPlans.some(
        (version) =>
          version.id === entry.trainingPlanVersionId && version.workspaceId === entry.workspaceId,
      ),
    );
  if (!valid)
    issues.push({
      code: "ACTIVE_PLAN_MISMATCH",
      sourcePath: "data/active.json",
      entity: "trainingActivations",
      field: "selectedVersion",
    });
}
