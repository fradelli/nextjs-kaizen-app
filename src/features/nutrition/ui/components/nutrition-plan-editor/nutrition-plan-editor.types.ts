import type {
  ActivateNutritionPlanResult,
  NutritionPlanCompositionSnapshot,
  SaveNutritionPlanResult,
} from "@/features/nutrition/application/nutrition-plan.types";

export type DraftItem = { key: string; food: string; quantity: string; unit: string };
export type DraftOption = {
  key: string;
  id: string;
  label: string;
  note: string;
  items: DraftItem[];
};
export type DraftMeal = {
  key: string;
  id: string;
  label: string;
  defaultTime: string;
  required: boolean;
  note: string;
  options: DraftOption[];
};
export type DraftDayType = {
  key: string;
  id: string;
  label: string;
  minimumKcal: string;
  maximumKcal: string;
  note: string;
  mealIds: string[];
};
/** The plan as the editor holds it: every field is text until it is saved. */
export type NutritionPlanDraft = { name: string; dayTypes: DraftDayType[]; meals: DraftMeal[] };

/** Field errors by `<item ID or "plan">:<field>`, as message keys. */
export type DraftErrors = Readonly<Record<string, string>>;

export type NutritionPlanEditorProps = Readonly<{
  /** `null` creates a plan. */
  plan: NutritionPlanCompositionSnapshot | null;
  save: (input: unknown) => Promise<SaveNutritionPlanResult>;
}>;

export type NutritionPlanActivateResult = ActivateNutritionPlanResult;
