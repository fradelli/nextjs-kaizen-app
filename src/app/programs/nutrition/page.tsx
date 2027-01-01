import { connection } from "next/server";

import { queryNutritionPlanList } from "@/features/nutrition/data/nutrition-plan-queries";
import { NutritionPlanList } from "@/features/nutrition/ui/components/nutrition-plan-list/nutrition-plan-list";
import {
  activateNutritionPlanAction,
  deleteNutritionPlanAction,
  orderNutritionPlansAction,
  renameNutritionPlanAction,
} from "./nutrition-plan-actions";

export default async function NutritionPlansPage() {
  // Plans are workspace data: render per request so the build never reads the database.
  await connection();
  const plans = await queryNutritionPlanList();
  return (
    <NutritionPlanList
      plans={plans}
      actions={{
        rename: renameNutritionPlanAction,
        activate: activateNutritionPlanAction,
        remove: deleteNutritionPlanAction,
        order: orderNutritionPlansAction,
      }}
    />
  );
}
