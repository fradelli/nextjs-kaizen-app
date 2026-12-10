import { notFound } from "next/navigation";
import { connection } from "next/server";

import {
  queryTodayScheduledTrainingStarts,
  queryTrainingPlan,
} from "@/features/training/data/training-queries";
import { TrainingPlanWorkout } from "@/features/training/ui/components/training-plan-workout/training-plan-workout";
import { startTrainingWorkoutAction } from "../../training-start-actions";

export default async function PlanWorkoutPage({
  params,
}: {
  params: Promise<{ planId: string; sessionId: string }>;
}) {
  await connection();
  const { planId, sessionId } = await params;
  const plan = await queryTrainingPlan(planId);
  const session = plan?.sessions.find((candidate) => candidate.sessionId === sessionId);
  if (!plan || !session) notFound();
  const startable = plan.active && session.assignmentRole === "main";
  const scheduledStarts = startable ? await queryTodayScheduledTrainingStarts() : {};

  return (
    <TrainingPlanWorkout
      plan={plan}
      session={session}
      scheduledStart={scheduledStarts[session.sessionId] ?? null}
      startAction={startTrainingWorkoutAction}
    />
  );
}
