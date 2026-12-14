import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

import { queryTrainingPlan } from "@/features/training/data/training-queries";
import { TrainingPlanView } from "@/features/training/ui/components/training-plan-view/training-plan-view";
import {
  activateTrainingPlanAction,
  renameTrainingPlanAction,
  renameTrainingWorkoutAction,
} from "../training-plan-actions";

export default async function PlanPage({ params }: { params: Promise<{ planId: string }> }) {
  await connection();
  const { planId } = await params;
  const plan = await queryTrainingPlan(planId);
  if (!plan) notFound();
  // A plan reads as one plan: an earlier version opens the one the list shows.
  const shown = plan.versions.find((version) => version.active) ?? plan.versions[0];
  if (shown && shown.id !== plan.id) redirect(`/plans/${encodeURIComponent(shown.id)}`);

  // Workouts start from their own page, never from the plan.
  return (
    <TrainingPlanView
      plan={plan}
      actions={{
        rename: renameTrainingPlanAction,
        renameWorkout: renameTrainingWorkoutAction,
        activate: activateTrainingPlanAction,
      }}
    />
  );
}
