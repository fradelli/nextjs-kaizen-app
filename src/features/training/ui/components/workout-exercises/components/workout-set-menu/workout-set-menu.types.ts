import type { TrainingPlanSet } from "@/features/training/domain/training-plan-composition.types";

export type WorkoutSetMenuProps = Readonly<{
  kind: TrainingPlanSet["kind"];
  onKind: (kind: TrainingPlanSet["kind"]) => void;
}>;
