import type { ReactNode } from "react";

export type SortableListProps = Readonly<{
  /** Moves the item at `from` to `to`. */
  onMove: (from: number, to: number) => void;
  /** An ordered list of `SortableRow`. */
  children: ReactNode;
}>;
