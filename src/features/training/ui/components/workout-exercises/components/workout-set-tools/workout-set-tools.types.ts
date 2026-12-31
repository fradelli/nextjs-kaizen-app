import type { ReactNode } from "react";

export type WorkoutSetToolsProps = Readonly<{
  /** Such as "Set 2" or "Warm-up 1". */
  name: string;
  /** The row of the set. */
  children: ReactNode;
  /** Without it, the row has no removal. */
  onRemove?: () => void;
}>;
