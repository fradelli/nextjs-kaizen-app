import { expect, it } from "vitest";
import { newActivityEditor } from "./todo-panel.utils";

const dates = ["2026-11-16", "2026-11-17", "2026-11-18"];

it.each([
  ["the next quarter hour", "2026-11-17T17:07:00Z", "14:15", "15:15", "2026-11-17"],
  ["the current quarter hour", "2026-11-17T17:15:30Z", "14:15", "15:15", "2026-11-17"],
  ["an end at midnight", "2026-11-18T01:50:00Z", "23:00", "00:00", "2026-11-18"],
  ["the last quarter hour of today", "2026-11-18T02:59:00Z", "23:45", "00:45", "2026-11-18"],
])("suggests %s when today is visible", (_, now, start, end, endDate) => {
  expect(newActivityEditor(dates, new Date(now))).toEqual({
    kind: "activity",
    date: "2026-11-17",
    start,
    end,
    endDate,
    fromPanel: true,
  });
});

it("leaves the default time of the form to the first visible date when today is not visible", () => {
  expect(newActivityEditor(dates, new Date("2026-11-20T17:07:00Z"))).toEqual({
    kind: "activity",
    date: "2026-11-16",
    fromPanel: true,
  });
});
