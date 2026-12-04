import { describe, expect, it } from "vitest";
import {
  firstProjectedTrainingDate,
  hasTrainingActivityStarted,
  isTrainingAgendaDateEditable,
  isTrainingExecutionDateEditable,
} from "./training-edit-window";

describe("training edit window", () => {
  it("allows agenda changes on any valid civil date", () => {
    expect(isTrainingAgendaDateEditable("2026-09-25")).toBe(true);
    expect(isTrainingAgendaDateEditable("2026-09-26")).toBe(true);
    expect(isTrainingAgendaDateEditable("2026-09-27")).toBe(true);
    expect(isTrainingAgendaDateEditable("2026-09-30")).toBe(true);
    expect(isTrainingAgendaDateEditable("2026-09-24")).toBe(true);
    expect(isTrainingAgendaDateEditable("2026-10-01")).toBe(true);
  });

  it("allows execution on today and any past date, never ahead of time", () => {
    const now = new Date("2026-09-26T15:00:00Z");
    expect(isTrainingExecutionDateEditable("2026-09-26", now)).toBe(true);
    expect(isTrainingExecutionDateEditable("2026-09-25", now)).toBe(true);
    expect(isTrainingExecutionDateEditable("2026-09-19", now)).toBe(true);
    expect(isTrainingExecutionDateEditable("2026-08-27", now)).toBe(true);
    expect(isTrainingExecutionDateEditable("2026-09-27", now)).toBe(false);
  });

  it("uses São Paulo dates at the UTC midnight boundary", () => {
    const now = new Date("2026-10-01T01:00:00Z");
    expect(isTrainingExecutionDateEditable("2026-09-30", now)).toBe(true);
    expect(isTrainingExecutionDateEditable("2026-09-29", now)).toBe(true);
    expect(isTrainingExecutionDateEditable("2026-10-01", now)).toBe(false);
    expect(isTrainingAgendaDateEditable("2026-10-04")).toBe(true);
    expect(isTrainingAgendaDateEditable("2026-10-05")).toBe(true);
  });

  it("lets an activity be done once its planned start has passed", () => {
    // 12:00 in São Paulo.
    const now = new Date("2026-09-26T15:00:00Z");
    expect(hasTrainingActivityStarted("2026-09-26", 11 * 60, now)).toBe(true);
    expect(hasTrainingActivityStarted("2026-09-26", 12 * 60, now)).toBe(true);
    expect(hasTrainingActivityStarted("2026-09-26", 12 * 60 + 1, now)).toBe(false);
    expect(hasTrainingActivityStarted("2026-09-26", null, now)).toBe(true);
    expect(hasTrainingActivityStarted("2026-09-25", 23 * 60, now)).toBe(true);
    expect(hasTrainingActivityStarted("2026-08-27", 23 * 60, now)).toBe(true);
    expect(hasTrainingActivityStarted("2026-09-27", null, now)).toBe(false);
    expect(hasTrainingActivityStarted("2026-09-27", 0, now)).toBe(false);
  });

  it("shows the active plan from its activation date, or from yesterday when newer", () => {
    const now = new Date("2026-09-26T15:00:00Z");
    expect(firstProjectedTrainingDate(new Date("2026-09-01T12:00:00Z"), now)).toBe("2026-09-01");
    expect(firstProjectedTrainingDate(new Date("2026-09-26T12:00:00Z"), now)).toBe("2026-09-25");
    // 01:00 UTC is still the previous São Paulo date.
    expect(firstProjectedTrainingDate(new Date("2026-09-10T01:00:00Z"), now)).toBe("2026-09-09");
  });

  it.each(["invalid", "2026-02-29"])("rejects invalid civil date %s", (civilDate) => {
    const now = new Date("2026-02-26T15:00:00Z");
    expect(isTrainingAgendaDateEditable(civilDate)).toBe(false);
    expect(isTrainingExecutionDateEditable(civilDate, now)).toBe(false);
    expect(hasTrainingActivityStarted(civilDate, null, now)).toBe(false);
  });
});
