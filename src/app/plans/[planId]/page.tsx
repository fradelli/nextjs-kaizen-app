import { notFound } from "next/navigation";
import { connection } from "next/server";

import { queryTrainingPlan } from "@/features/training/data/training-queries";
import { TrainingPlanView } from "@/features/training/ui/components/training-plan-view/training-plan-view";
import { activateTrainingPlanAction, renameTrainingPlanAction } from "../training-plan-actions";

export default async function PlanPage({ params }: { params: Promise<{ planId: string }> }) {
  await connection();
  const { planId } = await params;
  const plan = await queryTrainingPlan(planId);
  if (!plan) notFound();

  // Workouts start from their own page, never from the plan.
  return (
    <TrainingPlanView
      plan={plan}
      actions={{ rename: renameTrainingPlanAction, activate: activateTrainingPlanAction }}
    />
  );
}
