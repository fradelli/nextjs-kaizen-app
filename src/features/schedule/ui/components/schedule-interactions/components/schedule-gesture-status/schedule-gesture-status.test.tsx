import { afterEach, expect, it } from "vitest";
import {
  act,
  cleanup,
  render,
  screen,
} from "../../../../../../../../tests/support/render-localized";
import {
  activityFixture,
  mondayMinute as monday,
  todoFixture,
} from "../../../../../../../../tests/support/schedule-fixtures";
import type { ScheduleIntent } from "../../../../schedule-intent";
import { createSchedulePreviewStore } from "../../../../schedule-preview-store";
import { ScheduleGestureStatus } from "./schedule-gesture-status";

afterEach(cleanup);

it("announces the interval, the block, the error, or the group", () => {
  const preview = createSchedulePreviewStore();
  render(<ScheduleGestureStatus preview={preview} />);
  const status = screen.getByRole("status");
  const show = (intent: ScheduleIntent) => act(() => preview.set(intent));
  const interval = { start: monday + 540, end: monday + 600 };
  expect(status).toBeEmptyDOMElement();
  show({ kind: "create", ...interval });
  expect(status).toHaveTextContent("2026-11-30 09:00 → 2026-11-30 10:00");
  const activity = activityFixture({ id: "daily" });
  show({ kind: "move", activity, parent: activityFixture(), ...interval });
  expect(status).toHaveTextContent("Dentro de Work, 2026-11-30 09:00 → 2026-11-30 10:00");
  show({ kind: "create", ...interval, error: "invalid" });
  expect(status).not.toHaveTextContent("→");
  expect(status).not.toBeEmptyDOMElement();
  show({ kind: "group", todo: todoFixture(), listId: "other" });
  expect(status).toHaveTextContent("Mover para este grupo.");
});
