import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { TrainingDaySessionDto } from "@/features/training/application/training-dto";
import type {
  RunInput,
  RunResult,
  RunStep,
} from "@/features/training/application/workout-run.types";
import type { WorkoutRunEdit } from "@/features/training/ui/hooks/use-workout-run-edit/use-workout-run-edit.types";
import type { useTrainingActivityDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft";
import type { TrainingActivityExecutionDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.types";

export type WorkoutRunScope = NonNullable<RunInput["scope"]>;

export type UseWorkoutRunRecordInput = Readonly<{
  /** The workout that runs or just ended; `null` before it starts. */
  draft: TrainingActivityExecutionDraft | null;
  /** The exercises of the run in the form the workout screen reads. */
  session: TrainingDaySessionDto;
  edit: WorkoutRunEdit;
  execution: Pick<
    ReturnType<typeof useTrainingActivityDraft>,
    "updateRunSet" | "completeRunExercise" | "commentRunExercise" | "setRunRest"
  > &
    Readonly<{
      editRun: (
        steps: readonly RunStep[],
        scope: WorkoutRunScope,
        includeDependencies?: boolean,
      ) => Promise<RunResult | null>;
    }>;
  /** The date no longer accepts records, or the workout ended. */
  disabled: boolean;
  onCatalog: (added: readonly CatalogOption[]) => void;
}>;
