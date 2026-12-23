import type { DraftDayType, DraftMeal } from "../../nutrition-plan-editor.types";

export type NutritionDayTypeCardProps = Readonly<{
  dayType: DraftDayType;
  index: number;
  count: number;
  meals: readonly DraftMeal[];
  mealName: (meal: DraftMeal) => string;
  error: (key: string) => string | null;
  onChange: (dayType: DraftDayType) => void;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}>;
