import { comparePlansForList } from "@/features/plans/domain/plan-order.rules";
import {
  normalizeNutritionPlanComposition,
  nutritionPlanLimits,
  validateNutritionPlanComposition,
} from "../domain/nutrition-plan-composition.rules";
import type { NutritionPlanComposition } from "../domain/nutrition-plan-composition.types";
import type {
  ActivateNutritionPlanResult,
  NutritionPlanCompositionSnapshot,
  NutritionPlanDependencies,
  DeleteNutritionPlanResult,
  NutritionPlanListItem,
  OrderNutritionPlansInput,
  RenameNutritionPlanResult,
  SaveNutritionPlanResult,
} from "./nutrition-plan.types";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const planIdPattern = /^[A-Za-z0-9_.:-]{1,200}$/;

export type SaveNutritionPlanInput = Readonly<{
  planId: string;
  expectedRevision: number | null;
  idempotencyKey: string;
  composition: NutritionPlanComposition;
}>;

/**
 * Create a plan, or store a new version of one, in a single transaction. The workspace comes
 * from the server; the plan ID, expected revision, and idempotency key from the editor.
 */
export async function saveNutritionPlan(
  dependencies: NutritionPlanDependencies,
  input: SaveNutritionPlanInput,
): Promise<SaveNutritionPlanResult> {
  const creating = input.expectedRevision === null;
  if (creating ? !uuidPattern.test(input.planId) : !planIdPattern.test(input.planId))
    return invalid("planId");
  if (
    input.expectedRevision !== null &&
    (!Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0)
  )
    return invalid("expectedRevision");
  if (!uuidPattern.test(input.idempotencyKey)) return invalid("idempotencyKey");
  const composition = normalizeNutritionPlanComposition(input.composition);
  const issues = validateNutritionPlanComposition(composition);
  if (issues.length > 0) return { status: "invalid", issues };
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.saveNutritionPlan({
    workspaceId,
    planId: input.planId,
    expectedRevision: input.expectedRevision,
    idempotencyKey: input.idempotencyKey.toLowerCase(),
    composition,
  });
}

/** Give the plan another name and keep everything else, as a save of the editor would. */
export async function renameNutritionPlan(
  dependencies: NutritionPlanDependencies,
  input: Readonly<{ planVersionId: string; name: string; idempotencyKey: string }>,
): Promise<RenameNutritionPlanResult> {
  const name = input.name.trim();
  if (!name || name.length > nutritionPlanLimits.name) return { status: "invalid" };
  const current = await getNutritionPlanComposition(dependencies, input);
  if (!current) return { status: "not_found" };
  const result = await saveNutritionPlan(dependencies, {
    planId: current.planId,
    expectedRevision: current.revision,
    idempotencyKey: input.idempotencyKey,
    composition: { ...current.composition, name },
  });
  if (result.status === "saved" || result.status === "not_found" || result.status === "conflict")
    return { status: result.status };
  // The name is valid here, so any other refusal comes from the stored content.
  return { status: "failed" };
}

/**
 * Delete the plan: it leaves the list, its address, and activation, and its versions stay for the
 * meals recorded with them. The active plan is refused.
 */
export async function deleteNutritionPlan(
  dependencies: NutritionPlanDependencies,
  input: Readonly<{ planVersionId: string }>,
): Promise<DeleteNutritionPlanResult> {
  if (!uuidPattern.test(input.planVersionId)) return { status: "invalid" };
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.deleteNutritionPlan({
    workspaceId,
    planVersionId: input.planVersionId,
  });
}

/** The current content of the plan the address names; an earlier address opens the current one. */
export async function getNutritionPlanComposition(
  dependencies: NutritionPlanDependencies,
  input: Readonly<{ planVersionId: string }>,
): Promise<NutritionPlanCompositionSnapshot | null> {
  if (!uuidPattern.test(input.planVersionId)) return null;
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.findNutritionPlanComposition({
    workspaceId,
    planVersionId: input.planVersionId,
  });
}

/** The plans of the workspace, in the order of the list. */
export async function listNutritionPlans(
  dependencies: NutritionPlanDependencies,
): Promise<readonly NutritionPlanListItem[]> {
  const { workspaceId } = dependencies.resolveWorkspace();
  const plans = await dependencies.repository.listNutritionPlans(workspaceId);
  return Object.freeze([...plans].sort(comparePlansForList));
}

/** Make the plan version the only active nutrition plan of the workspace. */
export async function activateNutritionPlan(
  dependencies: NutritionPlanDependencies,
  input: Readonly<{ planVersionId: string }>,
): Promise<ActivateNutritionPlanResult> {
  if (!uuidPattern.test(input.planVersionId)) return { status: "invalid" };
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.activateNutritionPlan({
    workspaceId,
    planVersionId: input.planVersionId,
  });
}

/** Save the order of the list and, with `activate`, make that version the main plan, together. */
export async function orderNutritionPlans(
  dependencies: NutritionPlanDependencies,
  input: OrderNutritionPlansInput,
): Promise<ActivateNutritionPlanResult> {
  if (input.activate !== null && !uuidPattern.test(input.activate)) return { status: "invalid" };
  if (new Set(input.planIds).size !== input.planIds.length) return { status: "invalid" };
  const { workspaceId } = dependencies.resolveWorkspace();
  return dependencies.repository.orderNutritionPlans({ workspaceId, ...input });
}

function invalid(field: string): SaveNutritionPlanResult {
  return { status: "invalid", issues: [{ itemId: null, field, code: "invalid" }] };
}
