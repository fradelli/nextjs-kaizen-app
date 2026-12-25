import type { RefObject } from "react";

export type TrainingWarmupLinkDialogProps = Readonly<{
  warmupName: string;
  /** The main workouts of the plan the warm-up can be suggested before. */
  workouts: readonly Readonly<{ sessionId: string; name: string }>[];
  /** Returns the message of a failure, or `null` when it was linked. */
  link: (workoutId: string) => Promise<string | null>;
  restoreFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}>;
