import { createContext, useContext } from "react";
import type { ScheduleGesture } from "./gesture/schedule-gesture";

export const GestureContext = createContext<ScheduleGesture | null>(null);

/** Gesture of the schedule, or null where the calendar is only read. */
export const useScheduleInteraction = () => useContext(GestureContext);
