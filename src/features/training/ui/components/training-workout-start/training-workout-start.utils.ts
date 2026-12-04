import type { TrainingPlanDetailDto } from "@/features/training/application/training-dto";
import type { TrainingWorkoutWarmupOption } from "./training-workout-start.types";

/** Executor address of an activity; `start=1` makes the executor start its clock on arrival. */
export function trainingExecutorStartHref(activityId: string, civilDate: string): string {
  return `/workout/activity/${encodeURIComponent(activityId)}?date=${encodeURIComponent(civilDate)}&start=1`;
}

/** Warm-ups a workout can start with: its first compatible warm-up is suggested and listed first. */
export function resolveTrainingWorkoutWarmups(
  plan: TrainingPlanDetailDto,
  session: TrainingPlanDetailDto["sessions"][number],
): Readonly<{ suggestedWarmupId: string | null; warmups: readonly TrainingWorkoutWarmupOption[] }> {
  const warmups = plan.sessions
    .filter((candidate) => candidate.assignmentRole === "preparation")
    .map((candidate) => ({ sessionId: candidate.sessionId, name: candidate.name }));
  const suggestedWarmupId =
    session.compatiblePreparationSessionIds.find((sessionId) =>
      warmups.some((warmup) => warmup.sessionId === sessionId),
    ) ?? null;
  return {
    suggestedWarmupId,
    warmups: [
      ...warmups.filter((warmup) => warmup.sessionId === suggestedWarmupId),
      ...warmups.filter((warmup) => warmup.sessionId !== suggestedWarmupId),
    ],
  };
}
