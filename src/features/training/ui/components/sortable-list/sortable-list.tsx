"use client";

import { Accessibility } from "@dnd-kit/dom";
import { DragDropProvider } from "@dnd-kit/react";
import { isSortable } from "@dnd-kit/react/sortable";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

import type { SortableListProps } from "./sortable-list.types";

/** The drag area of one ordered list. Lists nest: each one moves only its own rows. */
export function SortableList({ onMove, children }: SortableListProps) {
  const t = useTranslations("programEditor");
  // A new descriptor would make the library register its accessibility plugin again.
  const accessibility = useMemo(
    () =>
      Accessibility.configure({
        screenReaderInstructions: t("moveInstructions"),
        announcements: {
          dragstart: () => t("moveStarted"),
          dragend: (event: { canceled: boolean }) =>
            t(event.canceled ? "moveCanceled" : "moveEnded"),
        },
      }),
    [t],
  );
  return (
    <DragDropProvider
      plugins={(defaults) => [
        ...defaults.filter((plugin) => plugin !== Accessibility),
        accessibility,
      ]}
      onDragEnd={(event) => {
        const { source } = event.operation;
        if (event.canceled || !isSortable(source)) return;
        if (source.initialIndex !== source.index) onMove(source.initialIndex, source.index);
      }}
    >
      {children}
    </DragDropProvider>
  );
}
