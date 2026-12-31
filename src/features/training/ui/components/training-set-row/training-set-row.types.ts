import type { ReactNode } from "react";

import type { TrainingDayExerciseDto } from "@/features/training/application/training-dto";
import type { TrainingSetDraft } from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.types";

export type TrainingSetRowProps = Readonly<{
  exercise: TrainingDayExerciseDto;
  set: TrainingSetDraft;
  /** The position among the sets of the same kind. */
  ordinal: number;
  /** Shown instead of the set number, such as the handle that moves the set. */
  marker?: ReactNode;
  /** What the person compares the set with: the last workout or the prescription. */
  reference: ReactNode;
  /** What each empty field suggests, by field: the prescription of the set. */
  placeholders?: Readonly<{ loadKg?: string; measure?: string; durationSeconds?: string }>;
  /** Fields that replace the load and the measures, such as those of the prescription. */
  fields?: Readonly<{ load: ReactNode; measures: ReactNode }>;
  disabled?: boolean;
  /** One measure as the person types it; it never applies to the program. */
  onMeasure?: (field: string, value: string) => void;
  onToggle?: () => void;
}>;
