import { useSyncExternalStore } from "react";
import { useDragOperation } from "@dnd-kit/react";
import { Card } from "@fradelli/ui/card";
import type { SchedulePreviewStore } from "../../schedule-interactions.types";

/** Name of the dragged item, only while the grid is not showing its preview. */
export function ScheduleDragLabel({ store }: { store: SchedulePreviewStore }) {
  const intent = useSyncExternalStore(store.subscribe, store.get, () => null);
  const { source } = useDragOperation();
  const title: unknown = source?.data.todo?.title ?? source?.data.activity?.title;
  if (typeof title !== "string" || (intent && intent.kind !== "group")) return null;
  return <Card className="max-w-48 truncate p-2 text-xs">{title}</Card>;
}
