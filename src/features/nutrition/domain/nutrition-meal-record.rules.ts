import type { NutritionPlanItem } from "./nutrition-plan-composition.types";
import type { MealExecutionStatus, NutritionEatenItem } from "./nutrition-day.types";
import { nutritionExtraUnits } from "./nutrition-meal-draft";

export const nutritionMealRecordLimits = Object.freeze({
  food: 120,
  quantity: 40,
  unit: 40,
  extras: 40,
  comment: 1000,
  description: 500,
});

type ConcludedStatus = Exclude<MealExecutionStatus, "pending">;

/**
 * The status of a concluded meal: as planned when every plan food was eaten with the plan's
 * quantity and nothing was added; skipped when nothing was eaten; different otherwise.
 */
export function nutritionMealStatus(
  plan: readonly NutritionPlanItem[],
  items: readonly NutritionEatenItem[],
): ConcludedStatus {
  const eaten = items.filter((item) => item.eaten);
  if (eaten.length === 0) return "skipped";
  const planned = items.filter((item) => !item.extra);
  const asPlanned =
    planned.length === plan.length &&
    !items.some((item) => item.extra) &&
    planned.every((item, index) => item.eaten && item.quantity === (plan[index]!.quantity ?? null));
  return asPlanned ? "followed_plan" : "followed_different";
}

/** What was eaten, from the recorded foods only; the database requires it for a different meal. */
export function nutritionMealDescription(items: readonly NutritionEatenItem[]): string {
  const text = items
    .filter((item) => item.eaten)
    .map((item) => [item.food, item.quantity, item.unit].filter(Boolean).join(" "))
    .join("; ");
  return text.length <= nutritionMealRecordLimits.description
    ? text
    : `${text.slice(0, nutritionMealRecordLimits.description - 1)}…`;
}

/**
 * The plan foods must be the option's, in its order, with the plan's food and unit; only the
 * quantity and whether it was eaten change. Extra foods are typed with a unit of g, ml, or L.
 */
export function validateNutritionMealItems(
  plan: readonly NutritionPlanItem[],
  items: readonly NutritionEatenItem[],
): boolean {
  const planned = items.filter((item) => !item.extra);
  const extras = items.filter((item) => item.extra);
  if (planned.length !== plan.length || extras.length > nutritionMealRecordLimits.extras)
    return false;
  const ordered = items.slice(0, planned.length).every((item) => !item.extra);
  if (!ordered) return false;
  const limits = (item: NutritionEatenItem) =>
    item.food.length <= nutritionMealRecordLimits.food &&
    (item.quantity ?? "").length <= nutritionMealRecordLimits.quantity &&
    (item.unit ?? "").length <= nutritionMealRecordLimits.unit;
  return (
    items.every(limits) &&
    planned.every(
      (item, index) =>
        item.food === plan[index]!.food && (item.unit ?? null) === (plan[index]!.unit ?? null),
    ) &&
    extras.every(
      (item) =>
        item.food.trim() !== "" &&
        (nutritionExtraUnits as readonly string[]).includes(item.unit ?? ""),
    )
  );
}
