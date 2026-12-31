import type { WorkoutRunEdit } from "@/features/training/ui/hooks/use-workout-run-edit/use-workout-run-edit.types";
import type { WorkoutRunRecord } from "@/features/training/ui/hooks/use-workout-run-record/use-workout-run-record";

export type WorkoutRunDialogsProps = Readonly<{ edit: WorkoutRunEdit; changes: WorkoutRunRecord }>;
