import type { ReactNode, Ref } from "react";

import type {
  RunningWorkoutDto,
  WorkoutActivityDto,
} from "@/features/training/application/workout-activity.types";
import type { TrainingExerciseHistory } from "@/features/training/domain/training-day.types";
import type { TrainingPlanWorkout } from "@/features/training/domain/training-plan-composition.types";
import type { WorkoutContainerProps } from "@/features/training/ui/components/workout-container/workout-container.types";
import type { ProgramDraft } from "@/features/training/ui/hooks/use-program-draft/use-program-draft";
import type { WorkoutActions } from "@/features/training/ui/training-action.types";

export type ReadWorkout = (
  input: Readonly<{ activityId: string; civilDate: string }>,
) => Promise<WorkoutActivityDto | null>;

export type ProgramWorkoutProps = Readonly<{
  ref?: Ref<HTMLElement>;
  program: ProgramDraft;
  workout: TrainingPlanWorkout;
  history: readonly TrainingExerciseHistory[];
  /** The activity of this workout when it is the one in progress. */
  running: RunningWorkoutDto | null;
  back: WorkoutContainerProps["back"];
  actions: WorkoutActions;
  /** Reads what the server recorded, after the workout ends or is corrected. */
  readWorkout: ReadWorkout;
  canStart: boolean;
  created: boolean;
  notice: ReactNode;
}>;
