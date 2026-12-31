import type { ReactNode } from "react";

import type { MenuItem } from "@/components/shared/menu-items/menu-items.types";

export type SortableRowProps = Readonly<{
  id: string;
  index: number;
  /** Names the row, its handle, and its copy, such as "Treino A". */
  name: string;
  disabled?: boolean;
  /** Whether the row stays in place, with no handle. */
  fixed?: boolean;
  /** Shown in the handle instead of the grip, such as the number of a set. */
  handleContent?: ReactNode;
  /** Names the handle when it does more than move the row. */
  handleLabel?: string;
  /** The items of the menu the handle opens, such as the type of a set; the moves come after them. */
  menu?: ReactNode;
  /**
   * Receives the handle, to place it in the row, and the moves for the menu of the row. A field or a
   * list in the row keeps its own press; a button or another control does with `data-no-drag`.
   */
  children: (handle: ReactNode, moves: readonly MenuItem[]) => ReactNode;
}>;
