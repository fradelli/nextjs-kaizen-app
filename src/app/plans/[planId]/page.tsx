import { notFound } from "next/navigation";
import { connection } from "next/server";

import {
  queryTodayScheduledTrainingStarts,
  queryTrainingPlan,
} from "@/features/training/data/training-queries";
import { TrainingPlanView } from "@/features/training/ui/components/training-plan-view/training-plan-view";
import { startTrainingWorkoutAction } from "../training-start-actions";

export default async function PlanPage({ params }: { params: Promise<{ planId: string }> }) {
  await connection();
  const { planId } = await params;
  const plan = await queryTrainingPlan(planId);
  if (!plan) notFound();
  // Only the active plan starts workouts, so only it needs today's schedule.
  const scheduledStarts = plan.active ? await queryTodayScheduledTrainingStarts() : {};

  return (
    <TrainingPlanView
      plan={plan}
      scheduledStarts={scheduledStarts}
      startAction={startTrainingWorkoutAction}
    />
  );
}
