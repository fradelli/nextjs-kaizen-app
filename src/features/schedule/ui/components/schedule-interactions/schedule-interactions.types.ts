import type {
  ScheduleActivity,
  ScheduleTodo,
} from "../schedule-workspace/schedule-workspace.types";

export type ScheduleIntent = {
  kind: "create" | "move" | "resize" | "reserve" | "group";
  start: number;
  end: number;
  activity?: ScheduleActivity;
  todo?: ScheduleTodo;
  /** Block that receives the task or the activity. */
  parent?: ScheduleActivity;
  listId?: string;
  error?: "invalid" | "occupied" | "conflict";
};
export type SchedulePreviewStore = {
  get: () => ScheduleIntent | null;
  set: (value: ScheduleIntent | null) => void;
  subscribe: (listener: () => void) => () => void;
};
export type SchedulePoint = { x: number; y: number };
