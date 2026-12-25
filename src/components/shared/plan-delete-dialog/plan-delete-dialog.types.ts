import type { RefObject } from "react";

export type PlanDeleteDialogProps = Readonly<{
  /** What is deleted, such as a plan or a workout, as the title names it. */
  name: string | null;
  /** What deleting keeps, such as the workouts already recorded. */
  note: string;
  /** Returns the message of a failure, or `null` when it was deleted. */
  remove: () => Promise<string | null>;
  /** Receives focus when the dialog closes without deleting. */
  restoreFocusRef: RefObject<HTMLElement | null>;
  /** After deleting: refresh the page, or leave it and move the focus. */
  onDeleted: () => void;
  onClose: () => void;
}>;
