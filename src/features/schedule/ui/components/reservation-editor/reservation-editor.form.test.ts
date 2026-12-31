import { describe, expect, it } from "vitest";
import {
  activityFixture,
  monday,
  reservationFixture,
  tuesday,
} from "../../../../../../tests/support/schedule-fixtures";
import {
  noBlock,
  reservationDraft,
  reservationFormSchema,
  type ReservationDraft,
} from "./reservation-editor.form";

// The block goes from 09:00 to 12:00, the task from 10:00 to 10:30, and its neighbor to 11:30.
const task = reservationFixture();
const neighbor = reservationFixture({
  id: "neighbor",
  startsAt: "2026-11-30T14:00:00.000Z",
  endsAt: "2026-11-30T14:30:00.000Z",
});
const range = { activities: [activityFixture()], reservations: [task, neighbor] };
const schema = reservationFormSchema(task, range, {
  invalidDate: "invalid date",
  endBeforeStart: "end before start",
  outsideBlock: "outside block",
  occupied: "occupied",
  invalid: "invalid",
});
const problems = (changes: Partial<ReservationDraft>) =>
  schema
    .safeParse({ ...reservationDraft(task, range), ...changes })
    .error?.issues.map(({ path, message }) => [path.join("."), message]);

describe("form of a scheduled task", () => {
  it("has a default value for every field of the schema", () => {
    expect(Object.keys(reservationDraft(task, range))).toEqual(Object.keys(schema.shape));
    expect(problems({})).toBeUndefined();
  });

  it.each([
    ["an end before the start", { endTime: "09:30" }, "endTime", "end before start"],
    ["an end equal to the start", { endTime: "10:00" }, "endTime", "end before start"],
    ["a start after the end", { startTime: "11:00" }, "endTime", "end before start"],
    ["an end outside the block", { endTime: "12:30" }, "blockId", "outside block"],
    [
      "a day outside the block",
      { startDate: tuesday, endDate: tuesday },
      "blockId",
      "outside block",
    ],
    ["a time that another task uses", { endTime: "11:15" }, "blockId", "occupied"],
    ["an empty date", { startDate: "" }, "startDate", "invalid date"],
    ["a year with five digits", { endDate: "12026-11-30" }, "endDate", "invalid date"],
  ])("refuses %s at its field", (_, changes, field, message) => {
    expect(problems(changes)).toEqual([[field, message]]);
  });

  it("accepts any interval outside the blocks, across days too", () => {
    expect(problems({ blockId: noBlock, endTime: "12:30" })).toBeUndefined();
    expect(
      problems({ blockId: noBlock, startDate: monday, endDate: tuesday, endTime: "01:00" }),
    ).toBeUndefined();
  });
});
