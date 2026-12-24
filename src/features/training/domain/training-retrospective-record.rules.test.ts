import { describe, expect, it } from "vitest";
import { supportsRetrospectiveTrainingRecord } from "./training-retrospective-record.rules";

describe("retrospective training record", () => {
  it.each([
    ["sport_practice", false, true],
    ["sport_practice", true, true],
    ["specific_training", false, true],
    ["specific_training", true, true],
    ["mobility", false, true],
    ["mobility", true, false],
    ["structured_training", true, false],
    ["structured_training", false, false],
  ] as const)("%s with session %s: %s", (type, hasSession, expected) => {
    expect(supportsRetrospectiveTrainingRecord(type, hasSession)).toBe(expected);
  });

  it("does not offer the record for a mobility whose session is unknown", () => {
    expect(supportsRetrospectiveTrainingRecord("mobility")).toBe(false);
    expect(supportsRetrospectiveTrainingRecord("sport_practice")).toBe(true);
  });
});
