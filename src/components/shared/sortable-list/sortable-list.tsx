"use client";

import type { DragDropManager } from "@dnd-kit/dom";
import { isSortable } from "@dnd-kit/dom/sortable";
import { DragOverlay } from "@dnd-kit/react";
import { DragCopy, DragProvider } from "@fradelli/ui/drag-and-drop";
import { useTranslations } from "next-intl";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { isHeldByKeyboard } from "@/lib/drag/use-held";
import { SortableListContext } from "./sortable-list.context";
import { sortableListStyles } from "./sortable-list.styles";
import type { SortableListProps } from "./sortable-list.types";
import { readGrip, readPlace, showPlace } from "./sortable-list.utils";

/**
 * The drag area of one ordered list: the gestures, the copy under the pointer, and what a screen
 * reader hears. Lists nest: each one moves only its own rows, so a list inside a row of another one
 * is marked with `data-no-drag`.
 */
export function SortableList({ count, pointerArea = "item", onMove, children }: SortableListProps) {
  const t = useTranslations("sortable");
  const [place, setPlace] = useState("");
  // Where the pointer holds the row. The keyboard has no copy.
  const [grip, setGrip] = useState<CSSProperties | null>(null);
  const start = useRef(0);
  const gesture = useRef<AbortController | null>(null);
  const refocusRef = useRef<string | null>(null);

  useEffect(() => {
    // The rows ran their effects before this one.
    refocusRef.current = null;
  });
  useEffect(() => () => gesture.current?.abort(), []);

  /** Follows the pointer and the keys while the person holds a row. */
  function follow(manager: DragDropManager, name: string) {
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    gesture.current?.abort();
    gesture.current = controller;
    const show = (to: number) => {
      if (!showPlace(manager, to)) return false;
      setPlace(t("place", { name, position: to + 1, count }));
      return true;
    };

    if (isHeldByKeyboard(manager)) {
      const step = (event: KeyboardEvent) => {
        const { source } = manager.dragOperation;
        if (!event.key.startsWith("Arrow") || !isSortable(source)) return;
        event.preventDefault();
        if (event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
        if (!show(source.index + (event.key === "ArrowUp" ? -1 : 1))) return;
        // Moving the row in the page drops the focus of its handle.
        focusHandle(source.handle);
        // A quick second key finds the row still sliding, and the page would stop where it is now
        // instead of at its place.
        source.element?.getAnimations().forEach((slide) => slide.finish());
        source.element?.scrollIntoView({ block: "nearest" });
      };
      window.addEventListener("keydown", step, options);
      return;
    }
    let pointerY = manager.dragOperation.position.current.y;
    const track = (event: PointerEvent) => {
      if (!event.isPrimary) return;
      pointerY = event.clientY;
      show(readPlace(manager, pointerY));
    };
    window.addEventListener("pointermove", track, options);
    window.addEventListener("pointerup", track, options);
    // The rows move under a pointer that stands still.
    window.addEventListener("scroll", () => show(readPlace(manager, pointerY)), options);
  }

  const list = useMemo(
    () => ({
      count,
      pointerArea,
      refocusRef,
      move: (from: number, to: number, name: string) => {
        if (to < 0 || to >= count) return;
        onMove(from, to);
        setPlace(t("place", { name, position: to + 1, count }));
      },
    }),
    [count, pointerArea, onMove, t],
  );

  return (
    <SortableListContext value={list}>
      <DragProvider
        pointerArea={pointerArea}
        // The list moves the row itself, by places.
        keyboardFeedback="none"
        messages={{
          instructions: t("moveInstructions"),
          started: t("moveStarted"),
          dropped: t("moveEnded"),
          canceled: t("moveCanceled"),
        }}
        onDragStart={({ operation: { source, position } }, manager) => {
          if (!isSortable(source) || !source.element) return;
          start.current = source.index;
          setPlace("");
          setGrip(isHeldByKeyboard(manager) ? null : readGrip(source.element, position.initial));
          follow(manager, String(source.data.name));
        }}
        onDragEnd={({ canceled, operation: { source } }, manager) => {
          gesture.current?.abort();
          if (!isSortable(source)) return;
          const from = start.current;
          const to = source.index;
          const byKeyboard = isHeldByKeyboard(manager);
          if (canceled) {
            setPlace("");
            if (showPlace(manager, from) && byKeyboard) focusHandle(source.handle);
          } else if (from !== to) {
            if (byKeyboard) refocusRef.current = String(source.id);
            // The library calls this in a transition, and a save pressed right after the drop would
            // still read the earlier order.
            flushSync(() => onMove(from, to));
          }
        }}
      >
        {children}
        <p role="status" className="sr-only">
          {place}
        </p>
        <DragOverlay className={sortableListStyles.overlay} dropAnimation={null}>
          {({ data }) =>
            grip === null ? null : (
              <DragCopy className={sortableListStyles.copy} style={grip}>
                {String(data.name)}
              </DragCopy>
            )
          }
        </DragOverlay>
      </DragProvider>
    </SortableListContext>
  );
}

function focusHandle(handle: Element | undefined) {
  if (handle instanceof HTMLElement) handle.focus({ preventScroll: true });
}
