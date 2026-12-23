import {
  nutritionPlanLimits,
  standardNutritionMeals,
} from "@/features/nutrition/domain/nutrition-plan-composition.rules";
import type {
  NutritionPlanComposition,
  NutritionPlanCompositionIssue,
} from "@/features/nutrition/domain/nutrition-plan-composition.types";
import type {
  DraftErrors,
  DraftItem,
  DraftMeal,
  DraftOption,
  NutritionPlanDraft,
} from "./nutrition-plan-editor.types";

const digits = /^\d+$/;
const time = /^([01]\d|2[0-3]):[0-5]\d$/;

export function newKey(): string {
  return crypto.randomUUID();
}

function shortId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

export function emptyItem(): DraftItem {
  return { key: newKey(), food: "", quantity: "", unit: "" };
}

export function emptyOption(): DraftOption {
  return { key: newKey(), id: shortId("option"), label: "", note: "", items: [emptyItem()] };
}

export function emptyDayType() {
  return {
    key: newKey(),
    id: shortId("day"),
    label: "",
    minimumKcal: "",
    maximumKcal: "",
    note: "",
    mealIds: [] as string[],
  };
}

export function toDraft(composition: NutritionPlanComposition | null): NutritionPlanDraft {
  if (!composition) return { name: "", dayTypes: [], meals: [] };
  return {
    name: composition.name,
    dayTypes: composition.dayTypes.map((dayType) => ({
      key: newKey(),
      id: dayType.id,
      label: dayType.label,
      minimumKcal: dayType.minimumKcal?.toString() ?? "",
      maximumKcal: dayType.maximumKcal?.toString() ?? "",
      note: dayType.note ?? "",
      mealIds: [...dayType.mealIds],
    })),
    meals: composition.meals.map((meal) => ({
      key: newKey(),
      id: meal.id,
      label: meal.label,
      defaultTime: meal.defaultTime ?? "",
      required: meal.required,
      note: meal.note ?? "",
      options: meal.options.map((option) => ({
        key: newKey(),
        id: option.id,
        label: option.label,
        note: option.note ?? "",
        items: option.items.map((item) => ({
          key: newKey(),
          food: item.food,
          quantity: item.quantity ?? "",
          unit: item.unit ?? "",
        })),
      })),
    })),
  };
}

/**
 * Add a standard meal in the standard order among the standard meals, with nothing filled in.
 * A stored meal with another name keeps its place.
 */
export function addStandardMeal(meals: readonly DraftMeal[], id: string): DraftMeal[] {
  const standard = standardNutritionMeals.find((meal) => meal.id === id);
  if (!standard || meals.some((meal) => meal.id === id)) return [...meals];
  const rank = (mealId: string) => standardNutritionMeals.findIndex((meal) => meal.id === mealId);
  const at = meals.findIndex((meal) => rank(meal.id) > rank(id));
  const meal: DraftMeal = {
    key: newKey(),
    id,
    label: standard.label,
    defaultTime: "",
    required: true,
    note: "",
    options: [],
  };
  const next = [...meals];
  next.splice(at < 0 ? next.length : at, 0, meal);
  return next;
}

export function move<T>(list: readonly T[], index: number, offset: -1 | 1): T[] {
  const next = [...list];
  const target = index + offset;
  if (target < 0 || target >= next.length) return next;
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

/** Errors the screen can find before saving; the server checks everything again. */
export function checkDraft(draft: NutritionPlanDraft): DraftErrors {
  const errors: Record<string, string> = {};
  if (!draft.name.trim()) errors["plan:name"] = "errorRequired";
  else if (draft.name.trim().length > nutritionPlanLimits.name)
    errors["plan:name"] = "errorTooLong";
  for (const dayType of draft.dayTypes) {
    if (!dayType.label.trim()) errors[`${dayType.id}:label`] = "errorRequired";
    const minimum = dayType.minimumKcal.trim();
    const maximum = dayType.maximumKcal.trim();
    if (
      (minimum || maximum) &&
      (!digits.test(minimum) || !digits.test(maximum) || Number(maximum) < Number(minimum))
    )
      errors[`${dayType.id}:energyRange`] = "errorEnergy";
  }
  for (const meal of draft.meals) {
    if (meal.defaultTime.trim() && !time.test(meal.defaultTime.trim()))
      errors[`${meal.id}:defaultTime`] = "errorTime";
    for (const option of meal.options) {
      if (!option.label.trim()) errors[`${option.id}:label`] = "errorRequired";
      option.items.forEach((item, index) => {
        if (!item.food.trim()) errors[`${option.id}:items.${index}.food`] = "errorRequired";
      });
    }
  }
  return errors;
}

/** The plan in the shape the server saves. Call only when `checkDraft` found nothing. */
export function toComposition(draft: NutritionPlanDraft): NutritionPlanComposition {
  const number = (value: string) => (value.trim() ? Number(value.trim()) : null);
  const text = (value: string) => (value.trim() ? value.trim() : null);
  return {
    name: draft.name.trim(),
    dayTypes: draft.dayTypes.map((dayType) => ({
      id: dayType.id,
      label: dayType.label.trim(),
      minimumKcal: number(dayType.minimumKcal),
      maximumKcal: number(dayType.maximumKcal),
      note: text(dayType.note),
      mealIds: draft.meals.map((meal) => meal.id).filter((id) => dayType.mealIds.includes(id)),
    })),
    meals: draft.meals.map((meal) => ({
      id: meal.id,
      label: meal.label,
      defaultTime: text(meal.defaultTime),
      required: meal.required,
      note: text(meal.note),
      options: meal.options.map((option) => ({
        id: option.id,
        label: option.label.trim(),
        note: text(option.note),
        items: option.items.map((item) => ({
          food: item.food.trim(),
          quantity: text(item.quantity),
          unit: text(item.unit),
        })),
      })),
    })),
  };
}

const issueMessages: Record<NutritionPlanCompositionIssue["code"], string> = {
  required: "errorRequired",
  too_long: "errorTooLong",
  invalid: "errorInvalid",
  duplicate: "errorDuplicate",
  too_many: "errorTooMany",
};

/** The server's issues as field errors of the screen. */
export function issuesToErrors(issues: readonly NutritionPlanCompositionIssue[]): DraftErrors {
  return Object.fromEntries(
    issues.map((issue) => [
      `${issue.itemId ?? "plan"}:${issue.field}`,
      issue.field === "energyRange"
        ? "errorEnergy"
        : issue.field === "defaultTime"
          ? "errorTime"
          : issueMessages[issue.code],
    ]),
  );
}

/** The first field with an error, in screen order, to receive focus. */
export function firstErrorField(errors: DraftErrors): string | null {
  return Object.keys(errors)[0] ?? null;
}
