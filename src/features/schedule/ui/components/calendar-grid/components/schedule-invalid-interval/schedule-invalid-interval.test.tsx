import { afterEach, expect, it } from "vitest";
import { cleanup, render } from "../../../../../../../../tests/support/render-localized";
import {
  mondayMinute as monday,
  todoFixture,
} from "../../../../../../../../tests/support/schedule-fixtures";
import type { ScheduleIntent } from "../../../../schedule-intent";
import { ScheduleInvalidInterval } from "./schedule-invalid-interval";

afterEach(cleanup);
const band = (intent: ScheduleIntent, date: string) =>
  render(<ScheduleInvalidInterval intent={intent} date={date} />).container.firstElementChild;

it("marks an invalid interval on each of its days and nothing on other days", () => {
  const intent = {
    kind: "create",
    start: monday + 1260,
    end: monday + 1440 + 720,
    error: "invalid",
  } as const;
  expect(band(intent, "2026-11-30")).toHaveStyle({ top: "87.5%", height: "12.5%" });
  expect(band(intent, "2026-12-01")).toHaveStyle({ top: "0%", height: "50%" });
  expect(band(intent, "2026-12-02")).toBeNull();
});

it("marks nothing for a valid interval or a group", () => {
  expect(band({ kind: "create", start: monday, end: monday + 60 }, "2026-11-30")).toBeNull();
  expect(band({ kind: "group", todo: todoFixture(), listId: "other" }, "2026-11-30")).toBeNull();
});
