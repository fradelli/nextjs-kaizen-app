import { expect, it, vi } from "vitest";
import {
  activityFixture,
  mondayMinute as monday,
  todoFixture,
} from "../../../../tests/support/schedule-fixtures";
import type { MoveIntent } from "./schedule-intent";
import { createSchedulePreviewStore } from "./schedule-preview-store";

it("notifies only when the shown result changes", () => {
  const store = createSchedulePreviewStore();
  const listener = vi.fn();
  const unsubscribe = store.subscribe(listener);
  const move: MoveIntent = {
    kind: "move",
    activity: activityFixture(),
    start: monday,
    end: monday + 180,
  };
  store.set(move);
  store.set({ ...move });
  expect(listener).toHaveBeenCalledTimes(1);
  store.set({ ...move, parent: activityFixture({ id: "outer" }) });
  store.set({ ...move, error: "invalid" });
  store.set({ kind: "group", todo: todoFixture(), listId: "other" });
  store.set({ kind: "create", start: monday, end: monday + 15 });
  expect(listener).toHaveBeenCalledTimes(5);
  unsubscribe();
  store.set(null);
  expect(listener).toHaveBeenCalledTimes(5);
  expect(store.get()).toBeNull();
});
