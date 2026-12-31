import type {
  StartTrainingWorkoutResult,
  TrainingMutationResult,
} from "../application/training-mutation.types";
import type { TrainingPlanManagementResult } from "../application/training-plan-management.types";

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

export type TrainingWorkoutStartState = StartTrainingWorkoutResult | Readonly<{ status: "idle" }>;
export type TrainingWorkoutStartAction = (
  previousState: TrainingWorkoutStartState,
  formData: FormData,
) => Promise<TrainingWorkoutStartState>;
