"use client";
import { useMemo, useState, type ReactNode } from "react";
import { DragDropProvider, DragOverlay } from "@dnd-kit/react";
import { Accessibility } from "@dnd-kit/dom";
import { useTranslations } from "next-intl";
import { createSchedulePreviewStore } from "../../schedule-preview-store";
import { useScheduleData } from "../schedule-workspace/schedule-workspace.context";
import { ScheduleDragLabel } from "./components/schedule-drag-label/schedule-drag-label";
import { ScheduleGestureConfirmation } from "./components/schedule-gesture-confirmation/schedule-gesture-confirmation";
import { ScheduleGestureStatus } from "./components/schedule-gesture-status/schedule-gesture-status";
import { useGestureProposal } from "./hooks/use-gesture-proposal";
import { useScheduleGestureController } from "./hooks/use-schedule-gesture-controller";
import { GestureContext } from "./schedule-interactions.context";
import { scheduleSensors } from "./schedule-interactions.constants";

export function ScheduleInteractions({ children }: { children: ReactNode }) {
  const { range, pending, lists } = useScheduleData();
  const t = useTranslations("schedule");
  const [preview] = useState(createSchedulePreviewStore);
  const { propose, decision, closeDecision } = useGestureProposal(preview);
  const disabled = pending || decision !== null;
  const gesture = useScheduleGestureController(preview, {
    range,
    disabled,
    newBlockTitle: (todo) => lists.items.find((list) => list.id === todo.listId)?.name ?? "",
    propose,
  });
  // A new descriptor would make the library register its accessibility plugin again.
  const accessibility = useMemo(
    () =>
      Accessibility.configure({
        screenReaderInstructions: t("dragInstructions"),
        announcements: {
          dragstart: () => t("dragStarted"),
          dragend: (event: { canceled: boolean }) =>
            t(event.canceled ? "dragCanceled" : "dragEnded"),
        },
      }),
    [t],
  );
  return (
    <GestureContext.Provider value={gesture}>
      <DragDropProvider
        sensors={scheduleSensors}
        plugins={(defaults) => [
          ...defaults.filter((plugin) => plugin !== Accessibility),
          accessibility,
        ]}
        onBeforeDragStart={(event) => {
          const { source, activatorEvent } = event.operation;
          // A reservation moves by keyboard in its editor, which Enter opens.
          const keyboardReservation =
            source?.data.reservation && activatorEvent instanceof KeyboardEvent;
          if (disabled || keyboardReservation) event.preventDefault();
        }}
        onDragStart={gesture.onDragStart}
        onDragMove={gesture.onDragMove}
        onDragEnd={gesture.onDragEnd}
      >
        <ScheduleGestureStatus preview={preview} />
        {children}
        <DragOverlay dropAnimation={null}>
          <ScheduleDragLabel preview={preview} />
        </DragOverlay>
      </DragDropProvider>
      {decision && <ScheduleGestureConfirmation intent={decision} close={closeDecision} />}
    </GestureContext.Provider>
  );
}
