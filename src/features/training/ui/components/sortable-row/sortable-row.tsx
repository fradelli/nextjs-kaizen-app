"use client";

import { PointerActivationConstraints, PointerSensor } from "@dnd-kit/dom";
import { useSortable } from "@dnd-kit/react/sortable";
import { Button } from "@fradelli/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@fradelli/ui/dropdown-menu";
import { GripVertical } from "lucide-react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useCallback, useState } from "react";

import type { SortableRowProps } from "./sortable-row.types";

// Enter and Space open what the handle opens, so only Alt+↑/↓ moves it with the keyboard.
// By default a mouse press on the handle already drags, which swallows the click; here a drag starts
// only once the mouse moves, or after a long press on a touch screen.
const tapOrDrag = [
  PointerSensor.configure({
    activationConstraints: (event) =>
      event.pointerType === "touch"
        ? [new PointerActivationConstraints.Delay({ value: 250, tolerance: 5 })]
        : [new PointerActivationConstraints.Distance({ value: 5 })],
  }),
];

/**
 * A list item that moves by its handle, with a mouse or a finger, or with Alt+↑/↓ on the handle.
 * With `menu`, the handle also opens a menu when the person taps it. A `fixed` row has no handle;
 * it is the same row, so what it holds stays when it can move again.
 */
export function SortableRow({
  id,
  index,
  name,
  disabled = false,
  fixed = false,
  className,
  handleContent,
  handleLabel,
  menu,
  onMove,
  children,
}: SortableRowProps) {
  const t = useTranslations("programEditor");
  const { ref, handleRef } = useSortable({
    id,
    index,
    disabled: disabled || fixed,
    ...(menu ? { sensors: tapOrDrag } : {}),
  });
  // The library marks the row itself as a button while it knows no handle, so it never sees the
  // handle leave: the row leaves with it.
  const keepHandle = useCallback(
    (element: Element | null) => {
      if (element) handleRef(element);
    },
    [handleRef],
  );
  const handleId = `move-${id}`;
  const [open, setOpen] = useState(false);

  function moveByKeyboard(event: KeyboardEvent) {
    if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    event.preventDefault();
    onMove(index, event.key === "ArrowUp" ? index - 1 : index + 1);
    // Moving the element in the page can drop its focus.
    requestAnimationFrame(() => document.getElementById(handleId)?.focus());
  }

  const handle = (
    <Button
      ref={keepHandle}
      id={handleId}
      type="button"
      variant={handleContent ? "secondary" : "ghost"}
      size="icon-sm"
      disabled={disabled}
      aria-label={handleLabel ?? t("moveItem", { name })}
      aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
      className="relative z-10 cursor-grab touch-none"
      onClick={menu ? () => setOpen(true) : undefined}
      onKeyDown={moveByKeyboard}
    >
      {handleContent ?? <GripVertical aria-hidden />}
    </Button>
  );

  return (
    <li ref={fixed ? undefined : ref} aria-label={name} className={className}>
      {children(
        fixed ? null : menu ? (
          // The menu asks to open on the press that may start a drag, so only a whole click opens it.
          <DropdownMenu open={open} onOpenChange={(next) => !next && setOpen(false)}>
            <DropdownMenuTrigger render={handle} />
            <DropdownMenuContent align="start">{menu}</DropdownMenuContent>
          </DropdownMenu>
        ) : (
          handle
        ),
      )}
    </li>
  );
}
