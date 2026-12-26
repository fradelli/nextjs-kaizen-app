import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

import { queryNutritionPlan } from "@/features/nutrition/data/nutrition-plan-queries";
import { NutritionPlanView } from "@/features/nutrition/ui/components/nutrition-plan-view/nutrition-plan-view";

export default async function NutritionPlanPage({
  params,
}: {
  params: Promise<{ planVersionId: string }>;
}) {
  await connection();
  const { planVersionId } = await params;
  const plan = await queryNutritionPlan(planVersionId);
  if (!plan) notFound();
  // An earlier version's address opens the current one.
  if (plan.planVersionId !== planVersionId)
    redirect(`/programs/nutrition/${encodeURIComponent(plan.planVersionId)}`);
  return <NutritionPlanView plan={plan} />;
}
