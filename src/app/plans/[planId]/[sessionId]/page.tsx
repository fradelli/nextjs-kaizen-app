import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

import { pickShownTrainingPlanVersion } from "@/features/training/application/list-training-plans";
import {
  queryTodayScheduledTrainingStarts,
  queryTrainingPlanWorkout,
} from "@/features/training/data/training-queries";
import { TrainingPlanWorkout } from "@/features/training/ui/components/training-plan-workout/training-plan-workout";
import {
  readTrainingWorkoutOrigin,
  trainingPlanWorkoutHref,
} from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";
import { startTrainingWorkoutAction } from "../../training-start-actions";

/** The workout screen, read only until the workout starts. */
export default async function PlanWorkoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ planId: string; sessionId: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  await connection();
  const { planId, sessionId } = await params;
  const origin = readTrainingWorkoutOrigin((await searchParams).from);
  const workout = await queryTrainingPlanWorkout(planId, sessionId);
  if (!workout) notFound();
  // An earlier composition of the plan opens the workout in the current one.
  const shown = pickShownTrainingPlanVersion(workout.plan.versions);
  if (shown && shown.id !== workout.plan.id)
    redirect(trainingPlanWorkoutHref(shown.id, sessionId, origin));
  const startable = workout.plan.active && workout.workout.role === "main";
  const scheduledStarts = startable ? await queryTodayScheduledTrainingStarts() : {};

  return (
    <TrainingPlanWorkout
      workout={workout}
      scheduledStart={scheduledStarts[sessionId] ?? null}
      startAction={startTrainingWorkoutAction}
      origin={origin}
    />
  );
}
