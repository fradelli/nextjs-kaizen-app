import { dragItemClassName } from "@fradelli/ui/drag-and-drop";

const row = `${dragItemClassName} rounded-lg`;

export const sortableRowStyles = {
  // The row has no border of its own. The margin takes back what the outline adds, so nothing moves.
  // What does not start a drag does not show the open hand.
  item: `${row} data-[held=pointer]:-m-px data-[held=pointer]:border [&_[data-no-drag]:not(button)]:cursor-auto`,
  handleOnly: "cursor-auto",
  // Above a link that covers the row.
  handle: "relative z-10 cursor-grab",
} as const;
