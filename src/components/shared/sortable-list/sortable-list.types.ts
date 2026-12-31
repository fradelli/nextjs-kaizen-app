import type { DragPointerArea } from "@fradelli/ui/drag-and-drop";
import type { ReactNode } from "react";

export type SortableListProps = Readonly<{
  /** How many rows the list has, to say each place and to stop at the ends. */
  count: number;
  /** `item` drags a row from any place of it; `handle` only from its handle. */
  pointerArea?: DragPointerArea;
  /** Moves the item at `from` to `to`. */
  onMove: (from: number, to: number) => void;
  /** An ordered list of `SortableRow`. */
  children: ReactNode;
}>;
