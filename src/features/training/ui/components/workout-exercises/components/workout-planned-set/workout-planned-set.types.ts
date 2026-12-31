import type { ReactNode } from "react";

import type { TrainingDayExerciseDto } from "@/features/training/application/training-dto";
import type { TrainingPlanSet } from "@/features/training/domain/training-plan-composition.types";
import type { WorkoutSetPosition } from "../../workout-exercises.types";

export type WorkoutPlannedSetProps = Readonly<{
  position: WorkoutSetPosition;
  exercise: TrainingDayExerciseDto;
  marker: ReactNode;
  reference: ReactNode;
  readOnly: boolean;
  disabled: boolean;
  onEdit: (next: TrainingPlanSet) => void;
}>;
