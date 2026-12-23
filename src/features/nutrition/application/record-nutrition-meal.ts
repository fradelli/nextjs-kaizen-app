import { isNutritionCivilDate } from "../domain/nutrition-civil-date";
import type { MealExecutionStatus, NutritionEatenItem } from "../domain/nutrition-day.types";
import { nutritionMealRecordLimits } from "../domain/nutrition-meal-record.rules";

export type RecordNutritionMealCommand = Readonly<{
  /** Repeat-safe key of this attempt; repeating it returns the first result. */
  operationId: string;
  civilDate: string;
  /** The plan version the page showed; a different one is a conflict. */
  planVersionId: string;
  mealDefinitionId: string;
  /** `null` when the meal has no record yet. */
  expectedRevision: number | null;
}> &
  (
    | Readonly<{
        action: "conclude";
        optionDefinitionId: string;
        items: readonly NutritionEatenItem[];
        comment: string | null;
      }>
    | Readonly<{ action: "reopen" }>
  );

export type RecordNutritionMealResult =
  | Readonly<{ status: "saved"; revision: number; mealStatus: MealExecutionStatus }>
  | Readonly<{ status: "conflict" }>
  | Readonly<{ status: "key_reused" }>
  | Readonly<{ status: "not_found" }>
  | Readonly<{ status: "invalid" }>;

export type NutritionMealRecordRepository = Readonly<{
  recordMeal(
    command: RecordNutritionMealCommand & Readonly<{ workspaceId: string }>,
  ): Promise<RecordNutritionMealResult>;
}>;

/** Conclude a meal with the option on screen, or reopen it to correct it. */
export async function recordNutritionMeal(
  dependencies: Readonly<{
    repository: NutritionMealRecordRepository;
    resolveWorkspace: () => Readonly<{ workspaceId: string }>;
  }>,
  command: RecordNutritionMealCommand,
): Promise<RecordNutritionMealResult> {
  if (!isNutritionCivilDate(command.civilDate)) return { status: "invalid" };
  if (
    command.action === "conclude" &&
    (command.comment ?? "").length > nutritionMealRecordLimits.comment
  )
    return { status: "invalid" };
  const { workspaceId } = dependencies.resolveWorkspace();
  const comment =
    command.action === "conclude" && command.comment?.trim() ? command.comment.trim() : null;
  return dependencies.repository.recordMeal({
    ...command,
    ...(command.action === "conclude" ? { comment } : {}),
    workspaceId,
  });
}
