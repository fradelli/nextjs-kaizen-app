import { redirect } from "next/navigation";

import {
  readTrainingWorkoutOrigin,
  trainingPlanWorkoutHref,
} from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";

/** The former address of a workout, which opens it on the one workout screen. */
export default async function PlanWorkoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ planId: string; sessionId: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const [{ planId, sessionId }, { from }] = await Promise.all([params, searchParams]);
  redirect(trainingPlanWorkoutHref(planId, sessionId, readTrainingWorkoutOrigin(from)));
}
