import type { TrainingMutationResult } from "../application/training-mutation.types";
import type { TrainingPlanManagementResult } from "../application/training-plan-management.types";
import type { WorkoutStartInput, WorkoutStartResult } from "../application/workout-activity.types";
import type { RunInput, RunResult } from "../application/workout-run.types";

/** A change of the plan itself, such as the name of a workout. */
export type TrainingPlanAction = (formData: FormData) => Promise<TrainingPlanManagementResult>;

export type TrainingActionState = TrainingMutationResult | Readonly<{ status: "idle" }>;
export type TrainingFormAction = (
  previousState: TrainingActionState,
  formData: FormData,
) => Promise<TrainingActionState>;

export type TrainingDayFormActions = Readonly<{
  addActivity: TrainingFormAction;
  updateActivity: TrainingFormAction;
  controlActivity: TrainingFormAction;
  saveActivityExercise: TrainingFormAction;
  deleteActivity: TrainingFormAction;
}>;

/** What the screen of a workout asks from the server. */
export type WorkoutActions = Readonly<{
  start: (input: WorkoutStartInput) => Promise<WorkoutStartResult>;
  run: (input: RunInput) => Promise<RunResult>;
  /** Finishes the workout, or corrects its feedback. */
  control: TrainingFormAction;
  saveExercise: TrainingFormAction;
  rename: TrainingPlanAction;
}>;
