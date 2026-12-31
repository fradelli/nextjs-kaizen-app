import type { ReactNode } from "react";

import type { WorkoutRunEdit } from "@/features/training/ui/hooks/use-workout-run-edit/use-workout-run-edit.types";

export type WorkoutEditActionsProps = Readonly<{
  /** `null` for a workout that no longer changes. */
  edit: Pick<WorkoutRunEdit, "editing" | "start" | "save" | "close"> | null;
  pending?: boolean;
  disabled?: boolean;
  /** The actions that start or end the workout; they wait while it is edited. */
  finish: ReactNode;
  discard?: ReactNode;
}>;
