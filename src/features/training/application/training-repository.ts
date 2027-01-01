import type {
  ActivateTrainingPlanVersionCommand,
  DeleteTrainingPlanCommand,
  OrderTrainingPlansCommand,
  RenameTrainingPlanCommand,
  RenameTrainingWorkoutCommand,
  TrainingPlanManagementResult,
} from "./training-plan-management.types";
import type {
  SaveTrainingPlanCommand,
  SaveTrainingPlanResult,
  TrainingPlanCompositionSnapshot,
  TrainingPlanExerciseOption,
} from "./training-plan-composition.types";
import type {
  CivilDate,
  TrainingDaySnapshot,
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
}>;

export interface TrainingRepository {
  findActiveTrainingPlan(workspaceId: string): Promise<TrainingPlanSnapshot | null>;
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
  /** Every plan version of the workspace, with the name given to its plan. */
  listTrainingPlans(workspaceId: string): Promise<readonly TrainingPlanSummarySnapshot[]>;
  /** One plan version of the workspace, with the names the workspace gave its workouts. */
  findTrainingPlanVersion(
    planVersionId: string,
    workspaceId: string,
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
  renameTrainingWorkout(input: RenameTrainingWorkoutCommand): Promise<TrainingPlanManagementResult>;
  activateTrainingPlanVersion(
    input: ActivateTrainingPlanVersionCommand,
  ): Promise<TrainingPlanManagementResult>;
  orderTrainingPlans(input: OrderTrainingPlansCommand): Promise<TrainingPlanManagementResult>;
  deleteTrainingPlan(input: DeleteTrainingPlanCommand): Promise<TrainingPlanManagementResult>;
}

export interface TrainingWorkoutStartRepository {
  startTrainingWorkout(input: StartTrainingWorkoutCommand): Promise<StartTrainingWorkoutResult>;
}

export interface TrainingPlanCompositionRepository {
  /** The newest definition of each known exercise; unknown IDs are left out. */
  findTrainingPlanExerciseOptions(
    exerciseIds: readonly string[],
  ): Promise<readonly TrainingPlanExerciseOption[]>;
  /** Save the whole composition atomically, or change nothing. */
  saveTrainingPlan(command: SaveTrainingPlanCommand): Promise<SaveTrainingPlanResult>;
  /** The current composition of the plan that owns this composition ID, if the workspace owns it. */
  findTrainingPlanComposition(
    input: Readonly<{
      workspaceId: string;
      planVersionId: string;
    }>,
  ): Promise<TrainingPlanCompositionSnapshot | null>;
}
