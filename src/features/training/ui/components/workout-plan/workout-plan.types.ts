import type { ReactNode, Ref } from "react";

import type { TrainingDaySessionDto } from "@/features/training/application/training-dto";
import type { TrainingExerciseHistory } from "@/features/training/domain/training-day.types";
import type { TrainingPlanWorkout } from "@/features/training/domain/training-plan-composition.types";
import type { ProgramDraft } from "@/features/training/ui/hooks/use-program-draft/use-program-draft";

export type WorkoutPlanProps = Readonly<{
  ref?: Ref<HTMLElement>;
  program: ProgramDraft;
  workout: TrainingPlanWorkout;
  /** What the person did in these exercises before, newest first. */
  history: readonly TrainingExerciseHistory[];
  back: Readonly<{
    href: string;
    label: string;
    /** Goes back inside the page instead of following the address. */
    onBack?: () => void;
    /** Whether going back leaves the program, so every unsaved change is lost. */
    leavesProgram: boolean;
  }>;
  /** Starts the workout; hidden while it is edited. */
  start: ReactNode;
  warmup?: TrainingDaySessionDto | null;
  /** The clock of a scheduled workout; without one, it shows zero. */
  clock?: ReactNode;
  /** Opens with the name selected, as for a workout just added. */
  created?: boolean;
  /** This screen is where the running workout resumes. */
  hideResume?: boolean;
  /** Shown above the exercises, such as why the workout cannot start. */
  notice?: ReactNode;
}>;
