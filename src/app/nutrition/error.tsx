"use client";

import { NutritionDayError } from "@/features/nutrition/ui/components/nutrition-day-error/nutrition-day-error";
import type { NutritionDayErrorProps } from "@/features/nutrition/ui/components/nutrition-day-error/nutrition-day-error.types";

export default function NutritionError(props: NutritionDayErrorProps) {
  return <NutritionDayError {...props} />;
}
