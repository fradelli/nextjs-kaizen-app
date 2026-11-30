import type { ScheduleIntent } from "./schedule-intent";

export type SchedulePreviewStore = ReturnType<typeof createSchedulePreviewStore>;

/** Transient intent of the current gesture. It notifies only when the shown result changes. */
export function createSchedulePreviewStore() {
  let current: ScheduleIntent | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set(next: ScheduleIntent | null) {
      if (intentKey(current) === intentKey(next)) return;
      current = next;
      listeners.forEach((listener) => listener());
    },
  };
}

function intentKey(intent: ScheduleIntent | null) {
  if (!intent) return null;
  if (intent.kind === "group") return `group:${intent.todo.id}:${intent.listId}`;
  const subject =
    "activity" in intent ? intent.activity.id : "todo" in intent ? intent.todo.id : "";
  const parent = "parent" in intent ? intent.parent?.id : "";
  return [intent.kind, intent.start, intent.end, intent.error, subject, parent].join(":");
}
