import type { ScheduleRange, ScheduleReservation } from "../../../../application/schedule-range";
import type { TodoItem } from "../../../../application/todo-list-page";
import type { ScheduleIntent, TimedActivity } from "../../../schedule-intent";
import type { Interval } from "../../../schedule-minutes";

export type Point = { x: number; y: number };
export type Edge = "start" | "end";
/** Interval and block chosen by keyboard, which does not follow a point of the grid. */
export type Placement = Interval & { parent?: TimedActivity };

export type Gesture =
  | { kind: "select"; pointerId: number; point: Point; anchor: number }
  | { kind: "resize"; pointerId: number; point: Point; activity: TimedActivity; edge: Edge }
  /** `grip` is the time from the start of the activity to the held point. */
  | { kind: "move"; point: Point; activity: TimedActivity; grip: number }
  | { kind: "schedule"; point: Point; todo: TodoItem; keyboard: boolean }
  /** One reservation of a task; `grip` is measured from its start. */
  | { kind: "reservation-move"; point: Point; reservation: ScheduleReservation; grip: number }
  | {
      kind: "reservation-resize";
      pointerId: number;
      point: Point;
      reservation: ScheduleReservation;
      edge: Edge;
    }
  /** `shiftHeld` gestures need no pick up and end when Shift is released. */
  | { kind: "place"; activity: TimedActivity; placement: Placement; shiftHeld: boolean };

/** What the gesture reads from React, refreshed after every render. */
export type GestureSources = {
  range: ScheduleRange;
  disabled: boolean;
  newBlockTitle: (todo: TodoItem) => string;
  propose: (intent: ScheduleIntent) => void;
};
