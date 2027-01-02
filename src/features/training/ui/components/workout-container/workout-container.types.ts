import type { ReactNode, Ref } from "react";

import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { TrainingActivityDto } from "@/features/training/application/training-dto";
import type { RecordedRun } from "@/features/training/application/workout-run.types";
import type { TrainingExerciseHistory } from "@/features/training/domain/training-day.types";
import type { TrainingPlanWorkout } from "@/features/training/domain/training-plan-composition.types";
import type { ProgramDraft } from "@/features/training/ui/hooks/use-program-draft/use-program-draft";
import type { WorkoutActions } from "@/features/training/ui/training-action.types";

/** What the person does with the workout now; the server's confirmation of a start is no moment. */
export type WorkoutMoment = "reading" | "editing" | "running" | "editingRun" | "completed";

export type WorkoutContainerProps = Readonly<{
  ref?: Ref<HTMLElement>;
  /** The activity of the workout; its ID is empty until a start creates one. */
  activity: TrainingActivityDto;
  civilDate: string;
  /** The composition to show: the working copy of the program, or the one a workout ended with. */
  workout: TrainingPlanWorkout;
  /** The program that edits the workout, or `null` when it no longer has it. */
  program: ProgramDraft | null;
  catalog?: readonly CatalogOption[];
  /** What the person did in these exercises before, newest first. */
  history?: readonly TrainingExerciseHistory[];
  back: Readonly<{
    href: string;
    label: string;
    /** Goes back inside the page or the browser history; `false` follows the address. */
    onBack?: () => boolean;
    /** Whether going back leaves the program, so every unsaved change is lost. */
    leavesProgram: boolean;
  }>;
  actions: WorkoutActions;
  /** Whether the program and the workout allow a start. */
  canStart: boolean;
  /** The workout in progress, when it is this one: it resumes here, and its lock does not stop it. */
  run: RecordedRun | null;
  /** Opens with the name selected, as for a workout just added. */
  created?: boolean;
  /** Shown above the exercises, such as why the workout cannot start. */
  notice?: ReactNode;
  /** The server recorded the end of this workout. */
  onFinished?: (activity: Readonly<{ activityId: string; civilDate: string }>) => void;
}>;
