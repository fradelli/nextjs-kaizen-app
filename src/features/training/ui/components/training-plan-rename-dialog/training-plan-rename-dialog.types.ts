import type { RefObject } from "react";

import type { TrainingPlanListItemDto } from "@/features/training/application/training-dto";
import type { TrainingPlanManagementAction } from "@/features/training/ui/training-plan-action.types";

export type TrainingPlanRenameDialogProps = Readonly<{
  plan: Pick<TrainingPlanListItemDto, "id" | "planId" | "name">;
  action: TrainingPlanManagementAction;
  restoreFocusRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}>;
