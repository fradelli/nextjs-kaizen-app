import { useSyncExternalStore } from "react";
import { useDragOperation } from "@dnd-kit/react";
import { DragCopy } from "@fradelli/ui/drag-and-drop";
import type { SchedulePreviewStore } from "../../../../schedule-preview-store";

/** Name of the dragged item, only while the grid is not showing its preview. */
export function ScheduleDragLabel({ preview }: { preview: SchedulePreviewStore }) {
  const intent = useSyncExternalStore(preview.subscribe, preview.get, () => null);
  const { source } = useDragOperation();
  const title: unknown =
    source?.data.todo?.title ?? source?.data.activity?.title ?? source?.data.reservation?.title;
  if (typeof title !== "string" || (intent && intent.kind !== "group")) return null;
  return <DragCopy className="max-w-48 truncate p-2 text-xs">{title}</DragCopy>;
}
