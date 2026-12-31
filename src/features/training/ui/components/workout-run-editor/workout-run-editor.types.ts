import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { TrainingDaySessionDto } from "@/features/training/application/training-dto";
import type {
  RunInput,
  RunResult,
  RunStep,
} from "@/features/training/application/workout-run.types";
import type { TrainingRunDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.types";
import type { WorkoutRunEdit } from "@/features/training/ui/hooks/use-workout-run-edit/use-workout-run-edit.types";
import type { TrainingSetDraft } from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.types";

export type WorkoutRunEditorProps = Readonly<{
  run: TrainingRunDraft;
  edit: WorkoutRunEdit;
  /** The exercises of the run in the form the workout screen reads. */
  session: TrainingDaySessionDto;
  catalog: Readonly<{
    items: readonly CatalogOption[];
    failed: boolean;
    add: (added: readonly CatalogOption[]) => void;
  }>;
  disabled?: boolean;
  onEdit: (
    steps: readonly RunStep[],
    scope: NonNullable<RunInput["scope"]>,
    includeDependencies?: boolean,
  ) => Promise<RunResult | null>;
  onSetChange: (key: string, set: TrainingSetDraft) => void;
  /** The notes of this workout, by catalog exercise ID. */
  comments: Readonly<Record<string, string>>;
  onComment: (exerciseId: string, comment: string) => void;
  onComplete: (itemId: string, completed: boolean) => void;
  onRest: (rest: TrainingRunDraft["rest"]) => void;
}>;
