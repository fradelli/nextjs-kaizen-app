import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

import { queryNutritionPlan } from "@/features/nutrition/data/nutrition-plan-queries";
import { NutritionPlanEditor } from "@/features/nutrition/ui/components/nutrition-plan-editor/nutrition-plan-editor";
import { saveNutritionPlanAction } from "../../nutrition-plan-actions";

export default async function EditNutritionPlanPage({
  params,
}: {
  params: Promise<{ planVersionId: string }>;
}) {
  await connection();
  const { planVersionId } = await params;
  const plan = await queryNutritionPlan(planVersionId);
  if (!plan) notFound();
  if (plan.planVersionId !== planVersionId)
    redirect(`/programs/nutrition/${encodeURIComponent(plan.planVersionId)}/edit`);
  return (
    <NutritionPlanEditor key={plan.planVersionId} plan={plan} save={saveNutritionPlanAction} />
  );
}
