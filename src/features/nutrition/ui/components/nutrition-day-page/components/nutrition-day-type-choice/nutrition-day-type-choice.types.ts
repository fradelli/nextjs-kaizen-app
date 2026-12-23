import type { NutritionDayType } from "@/features/nutrition/domain/nutrition-day.types";
import type { NutritionDayActions } from "../../nutrition-day-page.types";

export type NutritionDayTypeChoiceProps = Readonly<{
  civilDate: string;
  dayTypes: readonly NutritionDayType[];
  chosen: string | null;
  revision: number | null;
  /** Meals were recorded; the day type no longer changes. */
  frozen: boolean;
  action: NutritionDayActions["chooseDayType"];
}>;
