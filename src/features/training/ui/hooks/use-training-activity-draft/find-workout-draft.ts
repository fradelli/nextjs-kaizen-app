import { readActiveTrainingDrafts } from "@/features/training/ui/components/active-training-bar/active-training-bar.utils";
import type {
  TrainingActivityExecutionDraft,
  TrainingWorkoutSource,
} from "./use-training-activity-draft.types";

/** The workout of a program that runs on this device, whether the server recorded it or not. */
export function findWorkoutDraft(
  storage: Storage,
  source: TrainingWorkoutSource,
): TrainingActivityExecutionDraft | null {
  return (
    readActiveTrainingDrafts(storage).find(
      ({ run, workout }) =>
        run && workout?.workoutId === source.workoutId && workout.planId === source.planId,
    ) ?? null
  );
}
