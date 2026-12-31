import type { ReactNode, RefObject } from "react";

import type { PlanListItem, PlanListProps } from "../../plan-list.types";

export type PlanCardProps = Readonly<{
  initiallyEditing?: boolean;
  plan: PlanListItem;
  icon: ReactNode;
  nameMaxLength: number;
  rename: PlanListProps["rename"];
  /** Receives the "⋯" button, so focus returns to it after the confirmation. */
  onActivate: (trigger: RefObject<HTMLButtonElement | null>) => void;
  /** Receives the "⋯" button, as `onActivate` does. */
  onDelete: (trigger: RefObject<HTMLButtonElement | null>) => void;
}>;
