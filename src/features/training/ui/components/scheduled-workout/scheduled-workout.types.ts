import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { TrainingActivityDto } from "@/features/training/application/training-dto";
import type { RecordedRun } from "@/features/training/application/workout-run.types";
import type { TrainingExerciseHistory } from "@/features/training/domain/training-day.types";
import type { TrainingPlanWorkout } from "@/features/training/domain/training-plan-composition.types";
import type {
  ProgramEditorSave,
  ProgramEditorSnapshot,
} from "@/features/training/ui/components/program-editor/program-editor.types";
import type { WorkoutActions } from "@/features/training/ui/training-action.types";

export type ScheduledWorkoutProps = Readonly<{
  activity: TrainingActivityDto;
  civilDate: string;
  /** The workout as the program has it now, or as it ended; the page always finds one of them. */
  workout: TrainingPlanWorkout;
  /** The program that still has the workout, edited until the workout ends. */
  program: Readonly<{
    snapshot: ProgramEditorSnapshot;
    catalog: readonly CatalogOption[];
    history: readonly TrainingExerciseHistory[];
  }> | null;
  /** The workout in progress, when it is this one. */
  run: RecordedRun | null;
  save: ProgramEditorSave;
  actions: WorkoutActions;
}>;
