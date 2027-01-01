"use client";

import type { DragPointerArea } from "@fradelli/ui/drag-and-drop";
import { createContext, type RefObject, useContext } from "react";

export type SortableListValue = Readonly<{
  count: number;
  pointerArea: DragPointerArea;
  /** Moves a row at once, without a drag. */
  move: (from: number, to: number, name: string) => void;
  /** The row whose handle takes the focus back after the new order moved it in the page. */
  refocusRef: RefObject<string | null>;
}>;

export const SortableListContext = createContext<SortableListValue | null>(null);

/** The list around a row. */
export function useSortableList() {
  const list = useContext(SortableListContext);
  if (!list) throw new Error("A SortableRow needs a SortableList around it.");
  return list;
}
