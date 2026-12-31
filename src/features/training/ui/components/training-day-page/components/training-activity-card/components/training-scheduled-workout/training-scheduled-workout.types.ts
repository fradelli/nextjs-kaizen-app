import type { ReactNode } from "react";

import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { TrainingDaySessionDto } from "@/features/training/application/training-dto";
import type { TrainingExerciseHistory } from "@/features/training/domain/training-day.types";
import type {
  ProgramEditorSave,
  ProgramEditorSnapshot,
} from "@/features/training/ui/components/program-editor/program-editor.types";
import type { WorkoutPlanProps } from "@/features/training/ui/components/workout-plan/workout-plan.types";

/** The program of a scheduled workout, with what its screen needs to edit it. */
export type ScheduledWorkoutProgram = Readonly<{
  snapshot: ProgramEditorSnapshot;
  catalog: readonly CatalogOption[];
  history: readonly TrainingExerciseHistory[];
  save: ProgramEditorSave;
}>;

export type TrainingScheduledWorkoutProps = Readonly<{
  program: ScheduledWorkoutProgram;
  activityId: string;
  civilDate: string;
  /** The workout of the program that the activity follows. */
  sessionId: string;
  warmup: TrainingDaySessionDto | null;
  back: WorkoutPlanProps["back"];
  clock: ReactNode;
  /** What the execution reports, such as a draft that could not be kept. */
  notice: ReactNode;
  /** The start control; `ready` is false while a change waits for a save or a workout runs. */
  renderStart: (ready: boolean) => ReactNode;
}>;
