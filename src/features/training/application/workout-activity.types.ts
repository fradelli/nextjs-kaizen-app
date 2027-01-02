import type { TrainingPlanWorkout } from "../domain/training-plan-composition.types";
import type { StartTrainingWorkoutInput } from "./start-training-workout";
import type { TrainingActivityDto, TrainingDaySessionDto } from "./training-dto";
import type { StartTrainingWorkoutResult } from "./training-mutation.types";
import type { RecordedRun } from "./workout-run.types";

/** A workout of the schedule with its own composition, which a later program save does not change. */
export type WorkoutActivityDto = Readonly<{
  activity: TrainingActivityDto;
  civilDate: string;
  workout: TrainingPlanWorkout;
}>;

/** The workout in progress, which any device resumes. */
export type RunningWorkoutDto = WorkoutActivityDto & Readonly<{ run: RecordedRun }>;

export type WorkoutStartInput = StartTrainingWorkoutInput;

type Started = Extract<StartTrainingWorkoutResult, { status: "started" }>;
export type WorkoutStarted = Started &
  /** The warm-up of the activity, whose exercises its completion requires. */
  Readonly<{ preparation: TrainingDaySessionDto | null }>;
export type WorkoutStartResult = Exclude<StartTrainingWorkoutResult, Started> | WorkoutStarted;
