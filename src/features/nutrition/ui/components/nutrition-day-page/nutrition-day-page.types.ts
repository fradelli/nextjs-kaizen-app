import type { ChooseNutritionDayTypeResult } from "@/features/nutrition/application/choose-nutrition-day-type";
import type { NutritionDay } from "@/features/nutrition/domain/nutrition-day.types";

export type NutritionDayActions = Readonly<{
  chooseDayType: (input: unknown) => Promise<ChooseNutritionDayTypeResult>;
}>;

export type NutritionDayPageProps = Readonly<{ day: NutritionDay; actions: NutritionDayActions }>;
