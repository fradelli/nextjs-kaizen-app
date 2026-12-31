import type { ReactNode } from "react";

export type SortableRowProps = Readonly<{
  id: string;
  index: number;
  /** Names the row and its handle, such as "Treino A". */
  name: string;
  disabled?: boolean;
  /** Whether the row stays in place, with no handle. */
  fixed?: boolean;
  className?: string;
  /** Shown in the handle instead of the grip, such as the number of a set. */
  handleContent?: ReactNode;
  /** Names the handle when it does more than move the row. */
  handleLabel?: string;
  /** The items of the menu the handle opens, such as the options of a set. */
  menu?: ReactNode;
  /** The same move the list makes, for Alt+↑/↓. */
  onMove: (from: number, to: number) => void;
  /** Receives the handle, to place it in the row. */
  children: (handle: ReactNode) => ReactNode;
}>;
