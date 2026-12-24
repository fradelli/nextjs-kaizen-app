import type { NutritionDayMeal } from "@/features/nutrition/domain/nutrition-day.types";
import type { NutritionDayActions } from "../../nutrition-day-page.types";

export type NutritionMealCardProps = Readonly<{
  civilDate: string;
  planVersionId: string;
  meal: NutritionDayMeal;
  record: NutritionDayActions["recordMeal"];
}>;
