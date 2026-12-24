import type { DraftMeal } from "../../nutrition-plan-editor.types";

export type NutritionMealCardProps = Readonly<{
  meal: DraftMeal;
  /** The meal name as the screen shows it. */
  name: string;
  index: number;
  count: number;
  open: boolean;
  onToggleOpen: () => void;
  error: (key: string) => string | null;
  onChange: (meal: DraftMeal) => void;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}>;
