import { describe, expect, it } from "vitest";

import { readTrainingWorkoutOrigin, trainingPlanWorkoutHref } from "./training-workout-origin";

describe("readTrainingWorkoutOrigin", () => {
  it("recognizes the training page", () => {
    expect(readTrainingWorkoutOrigin("training")).toBe("training");
  });

  it.each([
    undefined,
    "",
    "plan",
    "Training",
    "/training",
    "https://evil",
    "//evil",
    ["training"],
    ["training", "training"],
    ["training", "https://evil"],
  ])("falls back to the plan for %j", (value) => {
    expect(readTrainingWorkoutOrigin(value)).toBe("plan");
  });
});

describe("trainingPlanWorkoutHref", () => {
  it("marks only workouts opened from the training page and encodes both IDs", () => {
    expect(trainingPlanWorkoutHref("a b", "t/1", "plan")).toBe("/programs/a%20b?workout=t%2F1");
    expect(trainingPlanWorkoutHref("a b", "t/1", "training")).toBe(
      "/programs/a%20b?workout=t%2F1&from=training",
    );
  });
});
