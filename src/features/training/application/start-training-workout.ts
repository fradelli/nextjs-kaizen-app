import { parseCivilDate } from "../domain/training-day.rules";
import { readTrainingClock } from "../domain/training-edit-window";
import type {
  StartTrainingWorkoutCommand,
  StartTrainingWorkoutResult,
} from "./training-mutation.types";
import type { TrainingWorkoutStartRepository } from "./training-repository";

export type StartTrainingWorkoutDependencies = Readonly<{
  repository: TrainingWorkoutStartRepository;
  resolveWorkspace: () => Readonly<{ workspaceId: string }>;
  now?: () => Date;
}>;

/** Start a workout of the active plan today, at the current time in the training time zone. */
export function startTrainingWorkout(
  dependencies: StartTrainingWorkoutDependencies,
  input: Omit<StartTrainingWorkoutCommand, "workspaceId" | "civilDate" | "currentMinute">,
): Promise<StartTrainingWorkoutResult> {
  const clock = readTrainingClock(dependencies.now?.() ?? new Date());
  return dependencies.repository.startTrainingWorkout({
    ...input,
    workspaceId: dependencies.resolveWorkspace().workspaceId,
    civilDate: parseCivilDate(clock.civilDate),
    currentMinute: clock.minute,
  });
}
