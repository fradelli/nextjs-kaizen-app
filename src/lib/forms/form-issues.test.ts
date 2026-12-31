import { describe, expect, it } from "vitest";
import { formErrorsFromIssues, type FormIssue } from "./form-issues";

const rows = new Map([["set-1", 0]]);
const options = {
  fieldOf: ({ itemId, field }: FormIssue) => {
    if (itemId === null) return field === "name" ? "name" : null;
    const row = rows.get(itemId);
    return row === undefined ? null : `sets.${row}.repetitions`;
  },
  messageOf: ({ code }: FormIssue) => `message of ${code}`,
};

describe("form errors from server issues", () => {
  it("keeps one error, the first, for two issues on one field", () => {
    const errors = formErrorsFromIssues(
      [
        { itemId: "set-1", field: "minimum", code: "required" },
        { itemId: "set-1", field: "maximum", code: "invalid" },
        { itemId: null, field: "name", code: "too_long" },
      ],
      options,
    );
    expect(errors).toEqual({
      fields: [
        { name: "sets.0.repetitions", message: "message of required" },
        { name: "name", message: "message of too_long" },
      ],
      form: [],
    });
  });

  it("separates the issues without a field, and says each reason once", () => {
    const errors = formErrorsFromIssues(
      [
        { itemId: null, field: "workouts", code: "too_many" },
        { itemId: "removed", field: "minimum", code: "too_many" },
        { itemId: null, field: "name", code: "required" },
      ],
      options,
    );
    expect(errors).toEqual({
      fields: [{ name: "name", message: "message of required" }],
      form: ["message of too_many"],
    });
  });
});
