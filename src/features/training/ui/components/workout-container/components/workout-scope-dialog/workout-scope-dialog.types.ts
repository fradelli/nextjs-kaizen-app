import type { RunInput } from "@/features/training/application/workout-run.types";

export type WorkoutScopeDialogProps = Readonly<{
  pending: boolean;
  onChoose: (scope: NonNullable<RunInput["scope"]>) => void;
  onClose: () => void;
}>;
