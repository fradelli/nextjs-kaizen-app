import type { RefObject } from "react";

type PlanName = Readonly<{ name: string | null }>;

export type PlanActivateDialogProps = Readonly<{
  plan: PlanName;
  /** The plan that stops being active, or `null` when none is active. */
  replacing: PlanName | null;
  /** What the change does not touch, such as the workouts already recorded. */
  note?: string;
  /** Returns the message of a failure, or `null` when the plan became active. */
  activate: () => Promise<string | null>;
  restoreFocusRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}>;
