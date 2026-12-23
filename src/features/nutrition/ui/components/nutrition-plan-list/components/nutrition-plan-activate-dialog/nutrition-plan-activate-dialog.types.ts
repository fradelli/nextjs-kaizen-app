import type { RefObject } from "react";

import type {
  ActivateNutritionPlanResult,
  NutritionPlanListItem,
} from "@/features/nutrition/application/nutrition-plan.types";

export type NutritionPlanActivateDialogProps = Readonly<{
  plan: NutritionPlanListItem;
  replacing: NutritionPlanListItem | null;
  action: (input: unknown) => Promise<ActivateNutritionPlanResult>;
  restoreFocusRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}>;
