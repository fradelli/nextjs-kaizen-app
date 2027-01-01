import type { DragDropManager } from "@dnd-kit/dom";
import { useDragDropManager } from "@dnd-kit/react";

/** Whether the person holds the item with the keyboard instead of a mouse or a finger. */
export function isHeldByKeyboard(manager: DragDropManager) {
  return manager.dragOperation.activatorEvent instanceof KeyboardEvent;
}

/**
 * The `data-held` of an item with `dragItemClassName`: `pointer` leaves an outline in its place,
 * and `keyboard` marks it where it is.
 */
export function useHeld(isDragSource: boolean) {
  const manager = useDragDropManager();
  if (!manager || !isDragSource) return undefined;
  return isHeldByKeyboard(manager) ? "keyboard" : "pointer";
}
