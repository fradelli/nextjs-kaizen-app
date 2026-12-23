import "server-only";

import { getDatabaseClient } from "@/lib/db/client";
import { resolveFixedWorkspace } from "@/lib/security/workspace";
import { getNutritionDay } from "../application/get-nutrition-day";
import type { NutritionDay } from "../domain/nutrition-day.types";
import { PrismaNutritionDayRepository } from "./prisma-nutrition-day-repository";

export async function queryNutritionDay(civilDate: string | null): Promise<NutritionDay> {
  return getNutritionDay(
    {
      repository: new PrismaNutritionDayRepository(getDatabaseClient()),
      resolveWorkspace: resolveFixedWorkspace,
    },
    { civilDate },
  );
}
