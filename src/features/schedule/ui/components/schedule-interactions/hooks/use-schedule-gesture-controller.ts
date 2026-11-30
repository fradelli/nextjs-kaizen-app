import { useEffect, useState } from "react";
import type { SchedulePreviewStore } from "../../../schedule-preview-store";
import { createScheduleGesture } from "../gesture/schedule-gesture";
import type { GestureSources } from "../gesture/schedule-gesture.types";

/** Connects the gesture to the page while the component is mounted. */
export function useScheduleGestureController(
  preview: SchedulePreviewStore,
  sources: GestureSources,
) {
  const [gesture] = useState(() => createScheduleGesture(preview));
  useEffect(() => gesture.sync(sources));
  useEffect(() => gesture.listen(), [gesture]);
  return gesture;
}
