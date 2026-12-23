import type {
  PlanDefinitionSnapshot,
  PlanDefinitionImportEnvironment,
} from "../../plan-definition-import/domain/plan-definition-import.types";
import {
  findPlanDefinitionSource,
  findPlanDefinitionSourceByPath,
} from "../../plan-definition-import/domain/plan-definition-source.utils";
import type { PersistedDefinitionSnapshot, IntegrityIssue } from "./persisted-data-integrity.types";
import { compareDefinitionFields, findSourceBatch } from "./definition-parity.utils";

function readPersistedPlanSelection(
  document: unknown,
): { active_plan_path?: unknown; active_plan_id?: unknown } | undefined {
  return document && typeof document === "object" && !Array.isArray(document)
    ? document
    : undefined;
}

export function validateImportProvenance(
  source: PlanDefinitionSnapshot,
  persisted: PersistedDefinitionSnapshot,
  environment: PlanDefinitionImportEnvironment,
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
  // The training plan is chosen in the app; only nutrition still follows its imported pointer.
  validateNutritionActivation(source, persisted, environment, issues);
}

function validateNutritionActivation(
  source: PlanDefinitionSnapshot,
  persisted: PersistedDefinitionSnapshot,
  environment: PlanDefinitionImportEnvironment,
  issues: IntegrityIssue[],
): void {
  const pointer = findPlanDefinitionSource(source.sources, "nutrition_pointer");
  if (!pointer) return;
  const planSource = findPlanDefinitionSourceByPath(
    source.sources,
    "nutrition_plan",
    pointer.document.active_plan_path,
  );
  if (!planSource) return;
  const batch = findSourceBatch(persisted.batches, planSource.path, planSource.sha256);
  const version = persisted.nutritionPlans.find((entry) => entry.importBatchId === batch?.id);
  const active = persisted.activations.filter(
    (entry) =>
      entry.domain === "nutrition" &&
      entry.logicalEnvironment === environment &&
      entry.supersededAt === null,
  );
  // O importador reutiliza a ativação quando a versão não muda: o lote do ponteiro
  // pode ser anterior, mas precisa documentar exatamente a mesma seleção.
  const pointerBatch = persisted.batches.find(
    (entry) => entry.id === active[0]?.pointerImportBatchId,
  );
  const selected = readPersistedPlanSelection(pointerBatch?.sourceDocument);
  if (
    active.length !== 1 ||
    !version ||
    active[0]?.nutritionPlanVersionId !== version.id ||
    pointerBatch?.sourceKind !== "nutrition_pointer" ||
    pointerBatch.result !== "completed" ||
    selected?.active_plan_path !== planSource.path ||
    selected.active_plan_id !== planSource.document.plan_id
  )
    issues.push({
      code: "ACTIVE_PLAN_MISMATCH",
      sourcePath: pointer.path,
      entity: "activations",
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
