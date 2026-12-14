import type { RefObject } from "react";

import type { TrainingPlanListItemDto } from "@/features/training/application/training-dto";
import type { TrainingPlanManagementAction } from "@/features/training/ui/training-plan-action.types";

export type TrainingPlanActivateDialogProps = Readonly<{
  plan: Pick<TrainingPlanListItemDto, "id" | "name">;
  /** The plan that stops being active, or `null` when none is active. */
  replacing: Readonly<{ name: string | null }> | null;
  action: TrainingPlanManagementAction;
  restoreFocusRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}>;
