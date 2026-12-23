import type { ReactNode } from "react";

import type { MealExecutionStatus } from "@/features/nutrition/domain/nutrition-day.types";
import type { NutritionFoodDraft } from "@/features/nutrition/domain/nutrition-meal-draft";

export type NutritionOptionCardProps = Readonly<{
  /** Prefix of the IDs inside the card. */
  id: string;
  title: ReactNode;
  titleId: string;
  /** Time and status, already joined. */
  meta: string;
  /** Name and position of the option, already joined. */
  optionLine: string | null;
  note: string | null;
  status: MealExecutionStatus;
  /** This option is the one the meal was concluded with. */
  concluded: boolean;
  /** Another option of the meal is concluded; this one waits until it is reopened. */
  locked: boolean;
  pending: boolean;
  toggleLabel: string;
  onToggle: () => void;
  foods: readonly NutritionFoodDraft[];
  onChangeFood: (key: string, change: Partial<NutritionFoodDraft> | null) => void;
  onAddFood: () => void;
  comment: string;
  onComment: (comment: string) => void;
  /** What the record shows when the option is concluded. */
  recorded: ReactNode;
  problem: ReactNode;
}>;
