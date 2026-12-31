import type { ReactNode } from "react";

export type WorkoutSetToolsProps = Readonly<{
  /** Such as "Set 2" or "Warm-up 1". */
  name: string;
  /** The row of the set. */
  children: ReactNode;
  onRemove: () => void;
}>;
