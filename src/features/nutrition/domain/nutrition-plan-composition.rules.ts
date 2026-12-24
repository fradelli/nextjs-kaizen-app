import type {
  NutritionPlanComposition,
  NutritionPlanCompositionIssue,
  NutritionPlanItem,
} from "./nutrition-plan-composition.types";

export const nutritionPlanLimits = Object.freeze({
  name: 80,
  label: 80,
  note: 1000,
  food: 120,
  quantity: 40,
  unit: 40,
  id: 64,
  dayTypes: 20,
  meals: 20,
  options: 20,
  items: 40,
  kcal: 20000,
});

const idPattern = /^[A-Za-z0-9_-]{1,64}$/;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Trim every text and turn blank optional text into `null`; nothing else changes. */
export function normalizeNutritionPlanComposition(
  composition: NutritionPlanComposition,
): NutritionPlanComposition {
  return Object.freeze({
    name: composition.name.trim(),
    dayTypes: Object.freeze(
      composition.dayTypes.map((dayType) =>
        Object.freeze({
          ...dayType,
          id: dayType.id.trim(),
          label: dayType.label.trim(),
          note: optionalText(dayType.note),
          mealIds: Object.freeze(dayType.mealIds.map((id) => id.trim())),
        }),
      ),
    ),
    meals: Object.freeze(
      composition.meals.map((meal) =>
        Object.freeze({
          ...meal,
          id: meal.id.trim(),
          label: meal.label.trim(),
          defaultTime: optionalText(meal.defaultTime),
          note: optionalText(meal.note),
          options: Object.freeze(
            meal.options.map((option) =>
              Object.freeze({
                id: option.id.trim(),
                label: option.label.trim(),
                note: optionalText(option.note),
                items: Object.freeze(option.items.map(normalizeItem)),
              }),
            ),
          ),
        }),
      ),
    ),
  });
}

/**
 * Every problem of a normalized plan. A plan may be saved with a name only; the screen decides
 * later what a plan needs before it can be activated.
 */
export function validateNutritionPlanComposition(
  composition: NutritionPlanComposition,
): readonly NutritionPlanCompositionIssue[] {
  const issues: NutritionPlanCompositionIssue[] = [];
  text(issues, null, "name", composition.name, nutritionPlanLimits.name, true);
  if (composition.dayTypes.length > nutritionPlanLimits.dayTypes)
    issues.push({ itemId: null, field: "dayTypes", code: "too_many" });
  if (composition.meals.length > nutritionPlanLimits.meals)
    issues.push({ itemId: null, field: "meals", code: "too_many" });

  const mealIds = new Set<string>();
  for (const meal of composition.meals) {
    identifier(issues, meal.id, mealIds);
    text(issues, meal.id, "label", meal.label, nutritionPlanLimits.label, true);
    text(issues, meal.id, "note", meal.note, nutritionPlanLimits.note, false);
    if (meal.defaultTime !== null && !timePattern.test(meal.defaultTime))
      issues.push({ itemId: meal.id, field: "defaultTime", code: "invalid" });
    if (meal.options.length > nutritionPlanLimits.options)
      issues.push({ itemId: meal.id, field: "options", code: "too_many" });
    const optionIds = new Set<string>();
    for (const option of meal.options) {
      identifier(issues, option.id, optionIds);
      text(issues, option.id, "label", option.label, nutritionPlanLimits.label, true);
      text(issues, option.id, "note", option.note, nutritionPlanLimits.note, false);
      if (option.items.length > nutritionPlanLimits.items)
        issues.push({ itemId: option.id, field: "items", code: "too_many" });
      option.items.forEach((item, index) => {
        const field = `items.${index}`;
        text(issues, option.id, `${field}.food`, item.food, nutritionPlanLimits.food, true);
        text(
          issues,
          option.id,
          `${field}.quantity`,
          item.quantity,
          nutritionPlanLimits.quantity,
          false,
        );
        text(issues, option.id, `${field}.unit`, item.unit, nutritionPlanLimits.unit, false);
      });
    }
  }

  const dayTypeIds = new Set<string>();
  for (const dayType of composition.dayTypes) {
    identifier(issues, dayType.id, dayTypeIds);
    text(issues, dayType.id, "label", dayType.label, nutritionPlanLimits.label, true);
    text(issues, dayType.id, "note", dayType.note, nutritionPlanLimits.note, false);
    energyRange(issues, dayType.id, dayType.minimumKcal, dayType.maximumKcal);
    const used = new Set<string>();
    for (const mealId of dayType.mealIds) {
      if (!mealIds.has(mealId) || used.has(mealId))
        issues.push({ itemId: dayType.id, field: "mealIds", code: "invalid" });
      used.add(mealId);
    }
  }
  return Object.freeze(issues);
}

function energyRange(
  issues: NutritionPlanCompositionIssue[],
  itemId: string,
  minimum: number | null,
  maximum: number | null,
): void {
  if (minimum === null && maximum === null) return;
  const valid = (value: number | null) =>
    value !== null &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= nutritionPlanLimits.kcal;
  if (!valid(minimum) || !valid(maximum) || maximum! < minimum!)
    issues.push({ itemId, field: "energyRange", code: "invalid" });
}

function identifier(issues: NutritionPlanCompositionIssue[], id: string, seen: Set<string>): void {
  if (!idPattern.test(id)) issues.push({ itemId: id || null, field: "id", code: "invalid" });
  else if (seen.has(id)) issues.push({ itemId: id, field: "id", code: "duplicate" });
  seen.add(id);
}

function text(
  issues: NutritionPlanCompositionIssue[],
  itemId: string | null,
  field: string,
  value: string | null,
  limit: number,
  required: boolean,
): void {
  if (value === null || value === "") {
    if (required) issues.push({ itemId, field, code: "required" });
    return;
  }
  if (value.length > limit) issues.push({ itemId, field, code: "too_long" });
}

function normalizeItem(item: NutritionPlanItem): NutritionPlanItem {
  return Object.freeze({
    food: item.food.trim(),
    quantity: optionalText(item.quantity),
    unit: optionalText(item.unit),
  });
}

function optionalText(value: string | null): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

/**
 * The meals a person can add, in their standard order. The label is stored as the meal's text;
 * the screen shows its own translated copy for each ID.
 */
export const standardNutritionMeals = Object.freeze([
  Object.freeze({ id: "breakfast", label: "Café da manhã" }),
  Object.freeze({ id: "morning_snack", label: "Lanche da manhã" }),
  Object.freeze({ id: "lunch", label: "Almoço" }),
  Object.freeze({ id: "afternoon_snack", label: "Lanche da tarde" }),
  Object.freeze({ id: "dinner", label: "Jantar" }),
  Object.freeze({ id: "supper", label: "Ceia" }),
]);

/**
 * A meal new to the plan comes only from the standard list, with its standard name. A meal the
 * stored plan already has keeps its name, whatever it is, so no stored meal is lost.
 */
export function validateNutritionPlanMealNames(
  composition: NutritionPlanComposition,
  storedLabels: ReadonlyMap<string, string>,
): readonly NutritionPlanCompositionIssue[] {
  const standard = new Map<string, string>(
    standardNutritionMeals.map((meal) => [meal.id, meal.label]),
  );
  return Object.freeze(
    composition.meals.flatMap((meal) => {
      const expected = storedLabels.get(meal.id) ?? standard.get(meal.id);
      return expected === meal.label
        ? []
        : [{ itemId: meal.id, field: "label", code: "invalid" as const }];
    }),
  );
}

/** A plan can be active only with a day type that has a meal with at least one option. */
export function meetsNutritionPlanActivationMinimum(
  composition: NutritionPlanComposition,
): boolean {
  const withOptions = new Set(
    composition.meals.filter((meal) => meal.options.length > 0).map((meal) => meal.id),
  );
  return composition.dayTypes.some((dayType) => dayType.mealIds.some((id) => withOptions.has(id)));
}
