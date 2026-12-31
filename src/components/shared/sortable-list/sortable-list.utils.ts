import type { DragDropManager } from "@dnd-kit/dom";
import { isSortable, type Sortable } from "@dnd-kit/dom/sortable";

/** Puts the copy beside the pointer, on the side of the row with more room for its name. */
export function readGrip(row: Element, pointer: { x: number; y: number }) {
  const { top, left, right } = row.getBoundingClientRect();
  const side =
    pointer.x - left < right - pointer.x
      ? { left: pointer.x - left }
      : { right: right - pointer.x };
  return { top: pointer.y - top, ...side };
}

/** The rows of the list, in the order they have now. */
function readRows(manager: DragDropManager): Sortable[] {
  return [...manager.registry.draggables]
    .flatMap((row) => (isSortable(row) ? [row.sortable] : []))
    .toSorted((first, second) => first.index - second.index);
}

/** The place under the pointer: how many other rows have their middle above it. */
export function readPlace(manager: DragDropManager, pointerY: number) {
  const held = manager.dragOperation.source?.id;
  return readRows(manager).filter(({ id, element }) => {
    if (id === held || !element) return false;
    const { top, height } = element.getBoundingClientRect();
    return top + height / 2 < pointerY;
  }).length;
}

/**
 * Shows the held row in another place at once. The order of the page changes only with the drop.
 * Rows have different heights, so the place is counted here instead of read from what the row covers.
 */
export function showPlace(manager: DragDropManager, to: number) {
  const { source } = manager.dragOperation;
  const rows = readRows(manager);
  const target = rows[to]?.element;
  if (!isSortable(source) || !source.element || !target || source.index === to) return false;
  target.insertAdjacentElement(to < source.index ? "beforebegin" : "afterend", source.element);
  rows
    .toSpliced(source.index, 1)
    .toSpliced(to, 0, source.sortable)
    .forEach((row, index) => {
      row.index = index;
    });
  return true;
}
