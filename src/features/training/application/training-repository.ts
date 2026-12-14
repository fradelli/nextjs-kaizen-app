import type {
  ActivateTrainingPlanVersionCommand,
  RenameTrainingPlanCommand,
  TrainingPlanManagementResult,
} from "./training-plan-management.types";
import type {
  CivilDate,
  TrainingDaySnapshot,
  TrainingEnvironment,
  TrainingExerciseHistory,
  TrainingPlanSnapshot,
  TrainingPlanSummarySnapshot,
} from "../domain/training-day.types";
import type {
  TrainingMutationResult,
  AddTrainingActivityCommand,
  ControlTrainingActivityCommand,
  DeleteTrainingActivityCommand,
  SaveTrainingActivityExerciseCommand,
  StartTrainingWorkoutCommand,
  StartTrainingWorkoutResult,
  UpdateTrainingActivityCommand,
} from "./training-mutation.types";

export type FindTrainingDayInput = Readonly<{
  workspaceId: string;
  civilDate: CivilDate;
  environment: TrainingEnvironment;
}>;

export interface TrainingRepository {
  findActiveTrainingPlan(environment: TrainingEnvironment): Promise<TrainingPlanSnapshot | null>;
  ensureScheduledTrainingDay(input: FindTrainingDayInput): Promise<void>;
  findTrainingDay(input: FindTrainingDayInput): Promise<TrainingDaySnapshot>;
}

export interface TrainingMutationRepository {
  addTrainingActivity(input: AddTrainingActivityCommand): Promise<TrainingMutationResult>;
  updateTrainingActivity(input: UpdateTrainingActivityCommand): Promise<TrainingMutationResult>;
  deleteTrainingActivity(input: DeleteTrainingActivityCommand): Promise<TrainingMutationResult>;
  controlTrainingActivity(input: ControlTrainingActivityCommand): Promise<TrainingMutationResult>;
  saveTrainingActivityExercise(
    input: SaveTrainingActivityExerciseCommand,
  ): Promise<TrainingMutationResult>;
}

export interface TrainingPlanCatalogRepository {
  /** Every plan version, with the name the workspace gave its plan. */
  listTrainingPlans(
    environment: TrainingEnvironment,
    workspaceId: string,
  ): Promise<readonly TrainingPlanSummarySnapshot[]>;
  findTrainingPlanVersion(
    planVersionId: string,
    environment: TrainingEnvironment,
  ): Promise<Readonly<{ plan: TrainingPlanSnapshot; active: boolean }> | null>;
}

export interface TrainingExerciseHistoryRepository {
  /** Main sets the workspace recorded for these exercises in completed activities, newest first. */
  listTrainingExerciseHistory(
    workspaceId: string,
    exerciseIds: readonly string[],
  ): Promise<readonly TrainingExerciseHistory[]>;
}

export interface TrainingPlanManagementRepository {
  renameTrainingPlan(input: RenameTrainingPlanCommand): Promise<TrainingPlanManagementResult>;
  activateTrainingPlanVersion(
    input: ActivateTrainingPlanVersionCommand,
  ): Promise<TrainingPlanManagementResult>;
}

export interface TrainingWorkoutStartRepository {
  startTrainingWorkout(input: StartTrainingWorkoutCommand): Promise<StartTrainingWorkoutResult>;
}
