import "server-only";

import { getDatabaseClient } from "@/lib/db/client";
import { resolveFixedWorkspace } from "@/lib/security/workspace";
import {
  getNutritionPlanComposition,
  listNutritionPlans,
} from "../application/manage-nutrition-plans";
import type {
  NutritionPlanCompositionSnapshot,
  NutritionPlanListItem,
} from "../application/nutrition-plan.types";
import { PrismaNutritionPlanRepository } from "./prisma-nutrition-plan-repository";

function dependencies() {
  return {
    repository: new PrismaNutritionPlanRepository(getDatabaseClient()),
    resolveWorkspace: resolveFixedWorkspace,
  };
}

export async function queryNutritionPlanList(): Promise<readonly NutritionPlanListItem[]> {
  return listNutritionPlans(dependencies());
}

export async function queryNutritionPlan(
  planVersionId: string,
): Promise<NutritionPlanCompositionSnapshot | null> {
  return getNutritionPlanComposition(dependencies(), { planVersionId });
}
