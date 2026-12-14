import { notFound } from "next/navigation";
import { connection } from "next/server";

import {
  queryTodayScheduledTrainingStarts,
  queryTrainingPlanWorkout,
} from "@/features/training/data/training-queries";
import { TrainingPlanWorkout } from "@/features/training/ui/components/training-plan-workout/training-plan-workout";
import { startTrainingWorkoutAction } from "../../training-start-actions";

/** The workout screen, read only until the workout starts. */
export default async function PlanWorkoutPage({
  params,
}: {
  params: Promise<{ planId: string; sessionId: string }>;
}) {
  await connection();
  const { planId, sessionId } = await params;
  const workout = await queryTrainingPlanWorkout(planId, sessionId);
  if (!workout) notFound();
  const startable = workout.plan.active && workout.workout.role === "main";
  const scheduledStarts = startable ? await queryTodayScheduledTrainingStarts() : {};

  return (
    <TrainingPlanWorkout
      workout={workout}
      scheduledStart={scheduledStarts[sessionId] ?? null}
      startAction={startTrainingWorkoutAction}
    />
  );
}
