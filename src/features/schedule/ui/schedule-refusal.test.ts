import { describe, expect, it } from "vitest";
import { refusalIssue } from "./schedule-refusal";

describe("refusal of the schedule", () => {
  it.each([
    ["immutable_tag", "name", "fixedTagName"],
    ["invalid_interval", "endTime", "endBeforeStart"],
    ["outside_parent", "blockId", "outsideBlock"],
    ["occupied", "blockId", "occupied"],
  ])("names the field of %s", (code, field, message) => {
    expect(refusalIssue({ error: "invalid", code })).toEqual({
      itemId: null,
      field,
      code,
      message,
    });
  });

  it("leaves the other reasons to the form", () => {
    expect(refusalIssue({ error: "conflict", code: "revision_changed" })).toMatchObject({
      field: "form",
      message: "conflict",
    });
    expect(refusalIssue({ error: "unavailable" })).toMatchObject({
      field: "form",
      code: "unavailable",
      message: "unavailable",
    });
  });
});
