import type { ChooseNutritionDayTypeResult } from "@/features/nutrition/application/choose-nutrition-day-type";
import type { RecordNutritionMealResult } from "@/features/nutrition/application/record-nutrition-meal";
import type { NutritionDay } from "@/features/nutrition/domain/nutrition-day.types";

export type NutritionDayActions = Readonly<{
  chooseDayType: (input: unknown) => Promise<ChooseNutritionDayTypeResult>;
  recordMeal: (input: unknown) => Promise<RecordNutritionMealResult>;
}>;

export type NutritionDayPageProps = Readonly<{ day: NutritionDay; actions: NutritionDayActions }>;
