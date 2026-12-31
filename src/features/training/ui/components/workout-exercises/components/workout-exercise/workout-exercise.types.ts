import type { ReactNode } from "react";

import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { TrainingDayExerciseDto } from "@/features/training/application/training-dto";
import type { TrainingPlanExercise } from "@/features/training/domain/training-plan-composition.types";
import type { WorkoutChange, WorkoutRecord } from "../../workout-exercises.types";

export type WorkoutExerciseProps = Readonly<{
  item: TrainingPlanExercise;
  index: number;
  /** The exercise in the form the set table reads. */
  exercise: TrainingDayExerciseDto;
  /** Absent while the catalog loads, or for an exercise that left it. */
  option: CatalogOption | undefined;
  /** Present while the workout runs. */
  record?: WorkoutRecord;
  footer?: ReactNode;
  readOnly: boolean;
  disabled: boolean;
  onMove: (from: number, to: number) => void;
  onChange: (next: TrainingPlanExercise, change: Omit<WorkoutChange, "exerciseId">) => void;
  onReplace: () => void;
  /** Copies the sets and notes to another exercise, chosen next. */
  onDuplicate: () => void;
  onRemove: () => void;
}>;
