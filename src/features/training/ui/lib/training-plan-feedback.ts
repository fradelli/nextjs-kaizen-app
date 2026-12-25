import type { TrainingPlanManagementResult } from "../../application/training-plan-management.types";

/** Message key for a plan action that did not save; `null` when it succeeded. */
export function trainingPlanFailureMessageKey(
  result: TrainingPlanManagementResult,
): "nameInvalid" | "planNotFound" | "activePlanLocked" | "actionFailed" | null {
  if (result.status === "saved" || result.status === "unchanged") return null;
  if (result.status === "invalid" && result.field === "name") return "nameInvalid";
  if (result.status === "not_found") return "planNotFound";
  if (result.status === "active_plan") return "activePlanLocked";
  return "actionFailed";
}
