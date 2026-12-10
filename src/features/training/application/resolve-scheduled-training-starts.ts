import { readTrainingClock } from "../domain/training-edit-window";
import { getTrainingDay } from "./get-training-day";
import type { GetTrainingDayDependencies } from "./get-training-day.types";
import type { ScheduledTrainingStartsDto, TrainingDayDto } from "./training-dto";

/** Today's plan workouts that are scheduled and not finished, so "Iniciar treino" opens them. */
export async function getTodayScheduledTrainingStarts(
  dependencies: GetTrainingDayDependencies & Readonly<{ now?: () => Date }>,
): Promise<ScheduledTrainingStartsDto> {
  const { civilDate } = readTrainingClock(dependencies.now?.() ?? new Date());
  return resolveScheduledTrainingStarts(await getTrainingDay(dependencies, { civilDate }));
}

export function resolveScheduledTrainingStarts(day: TrainingDayDto): ScheduledTrainingStartsDto {
  const starts: Record<string, { activityId: string; civilDate: TrainingDayDto["civilDate"] }> = {};
  for (const activity of day.activities) {
    if (!activity.structured || activity.status === "completed" || activity.status === "skipped")
      continue;
    starts[activity.structured.main.sessionId] ??= {
      activityId: activity.id,
      civilDate: day.civilDate,
    };
  }
  return Object.freeze(starts);
}
