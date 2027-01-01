"use client";

import { useDragDropManager } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import { Button } from "@fradelli/ui/button";
import { cn } from "@fradelli/ui/cn";
import { DRAG_TRANSITION } from "@fradelli/ui/drag-and-drop";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@fradelli/ui/dropdown-menu";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { MenuItems } from "@/components/shared/menu-items/menu-items";
import { useSortableList } from "@/components/shared/sortable-list/sortable-list.context";
import { useHeld } from "@/lib/drag/use-held";
import { sortableRowStyles } from "./sortable-row.styles";
import type { SortableRowProps } from "./sortable-row.types";

/**
 * A row of a `SortableList`. It moves by mouse or finger, from where the list says; by keyboard with
 * Space on its handle; and at once with Alt+↑/↓ or its menu. With `menu`, a click or Enter on the
 * handle opens that menu. A `fixed` row has no handle; it is the same row, so what it holds stays
 * when it can move again.
 */
export function SortableRow({
  id,
  index,
  name,
  disabled = false,
  fixed = false,
  handleContent,
  handleLabel,
  menu,
  children,
}: SortableRowProps) {
  const t = useTranslations("sortable");
  const { count, pointerArea, move, refocusRef } = useSortableList();
  const manager = useDragDropManager();
  const { ref, handleRef, isDragSource } = useSortable({
    id,
    index,
    disabled: disabled || fixed,
    data: { name },
    transition: DRAG_TRANSITION,
    // The list keeps the order, so the library does not move the rows by itself.
    plugins: [],
  });
  const handle = useRef<HTMLElement | null>(null);
  // The library marks the row itself as a button while it knows no handle, so it never sees the
  // handle leave: the row leaves with it.
  const keepHandle = useCallback(
    (element: HTMLElement | null) => {
      handle.current = element;
      if (element) handleRef(element);
    },
    [handleRef],
  );
  const [open, setOpen] = useState(false);
  const dragged = useRef(false);

  useEffect(() => {
    if (isDragSource) dragged.current = true;
  }, [isDragSource]);
  useLayoutEffect(() => {
    if (refocusRef.current === id) handle.current?.focus();
  }, [id, index, refocusRef]);

  function moveByKeyboard(event: KeyboardEvent) {
    if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    event.preventDefault();
    if (!manager?.dragOperation.status.idle) return;
    refocusRef.current = id;
    move(index, event.key === "ArrowUp" ? index - 1 : index + 1, name);
  }

  /** A finger that holds the row and lets go also sends a click, which must open nothing. */
  function ignoreClickOfDrop(event: MouseEvent) {
    if (!dragged.current || event.detail === 0) return;
    dragged.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  const moves =
    fixed || count < 2
      ? []
      : [
          {
            key: "moveUp",
            label: t("moveUp"),
            icon: <ArrowUp aria-hidden />,
            disabled: disabled || index === 0,
            onSelect: () => move(index, index - 1, name),
          },
          {
            key: "moveDown",
            label: t("moveDown"),
            icon: <ArrowDown aria-hidden />,
            disabled: disabled || index === count - 1,
            onSelect: () => move(index, index + 1, name),
          },
        ];

  const button = (
    <Button
      ref={keepHandle}
      type="button"
      variant={handleContent ? "secondary" : "ghost"}
      size="icon-sm"
      disabled={disabled}
      aria-label={handleLabel ?? t("moveItem", { name })}
      aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
      className={sortableRowStyles.handle}
      onClick={menu ? () => setOpen(true) : undefined}
      onKeyDown={moveByKeyboard}
    >
      {handleContent ?? <GripVertical aria-hidden />}
    </Button>
  );

  return (
    <li
      ref={fixed ? undefined : ref}
      aria-label={name}
      data-held={useHeld(isDragSource)}
      className={
        fixed
          ? undefined
          : cn(sortableRowStyles.item, pointerArea === "handle" && sortableRowStyles.handleOnly)
      }
      onPointerDownCapture={() => {
        dragged.current = false;
      }}
      onClickCapture={ignoreClickOfDrop}
    >
      {children(
        fixed ? null : menu ? (
          // The menu asks to open on the press that may start a drag, so only a whole click opens it.
          <DropdownMenu open={open} onOpenChange={(next) => !next && setOpen(false)}>
            <DropdownMenuTrigger render={button} />
            <DropdownMenuContent align="start">
              {menu}
              {moves.length ? <DropdownMenuSeparator /> : null}
              <MenuItems items={moves} />
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          button
        ),
        moves,
      )}
    </li>
  );
}
