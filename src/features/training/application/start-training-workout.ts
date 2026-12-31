import { parseCivilDate } from "../domain/training-day.rules";
import { readTrainingClock } from "../domain/training-edit-window";
import type { StartTrainingWorkoutResult } from "./training-mutation.types";
import type { TrainingWorkoutStartRepository } from "./training-repository";

/** The completion of a workout accepts the same window for its start. */
const OLDEST_START_MS = 7 * 86_400_000;
const CLOCK_TOLERANCE_MS = 120_000;

export type StartTrainingWorkoutDependencies = Readonly<{
  repository: TrainingWorkoutStartRepository;
  resolveWorkspace: () => Readonly<{ workspaceId: string }>;
  now?: () => Date;
}>;

export type StartTrainingWorkoutInput = Readonly<{
  activityId: string;
  civilDate: string;
  sessionId: string;
  planRevision: number | null;
  startedAt: string;
}>;

/**
 * Record a workout that the browser already started. The request may arrive late or twice: the
 * day and the clock are those of the press, and the same request finds what it recorded before.
 */
export async function startTrainingWorkout(
  dependencies: StartTrainingWorkoutDependencies,
  input: StartTrainingWorkoutInput,
): Promise<StartTrainingWorkoutResult> {
  const pressed = new Date(input.startedAt);
  const age = (dependencies.now?.() ?? new Date()).getTime() - pressed.getTime();
  if (!(age <= OLDEST_START_MS && age >= -CLOCK_TOLERANCE_MS))
    return { status: "invalid", message: "O horário de início do treino não é aceito." };
  const clock = readTrainingClock(pressed);
  return dependencies.repository.startTrainingWorkout({
    ...input,
    workspaceId: dependencies.resolveWorkspace().workspaceId,
    civilDate: parseCivilDate(input.civilDate),
    startedOn: { civilDate: parseCivilDate(clock.civilDate), minute: clock.minute },
  });
}
