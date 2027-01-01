"use client";
import { useState, type ReactNode } from "react";
import { DragOverlay } from "@dnd-kit/react";
import { DragProvider } from "@fradelli/ui/drag-and-drop";
import { useTranslations } from "next-intl";
import { createSchedulePreviewStore } from "../../schedule-preview-store";
import { useScheduleData } from "../schedule-workspace/schedule-workspace.context";
import { ScheduleDragLabel } from "./components/schedule-drag-label/schedule-drag-label";
import { ScheduleGestureConfirmation } from "./components/schedule-gesture-confirmation/schedule-gesture-confirmation";
import { ScheduleGestureStatus } from "./components/schedule-gesture-status/schedule-gesture-status";
import { useGestureProposal } from "./hooks/use-gesture-proposal";
import { useScheduleGestureController } from "./hooks/use-schedule-gesture-controller";
import { GestureContext } from "./schedule-interactions.context";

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
  return (
    <GestureContext.Provider value={gesture}>
      <DragProvider
        messages={{
          instructions: t("dragInstructions"),
          started: t("dragStarted"),
          dropped: t("dragEnded"),
          canceled: t("dragCanceled"),
        }}
        onBeforeDragStart={(event) => {
          const { source, activatorEvent } = event.operation;
          // A reservation moves by keyboard in its editor, which Enter opens. On a phone, the tasks
          // open in a dialog over the grid, so a finger has no day to drop them on.
          const unavailable =
            activatorEvent instanceof KeyboardEvent
              ? source?.data.reservation
              : source?.element?.closest('[role="dialog"]');
          if (disabled || unavailable) event.preventDefault();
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
      </DragProvider>
      {decision && <ScheduleGestureConfirmation intent={decision} close={closeDecision} />}
    </GestureContext.Provider>
  );
}
