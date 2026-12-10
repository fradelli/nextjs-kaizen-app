import { describe, expect, it } from "vitest";

import { orderTrainingPlanSessionsForReading } from "./order-training-plan-sessions";

describe("orderTrainingPlanSessionsForReading", () => {
  it("lists main workouts first and then warm-ups, each group in session ID order", () => {
    const sessions = [
      { sessionId: "footvolley_warmup", assignmentRole: "preparation" },
      { sessionId: "lower", assignmentRole: "main" },
      { sessionId: "push_warmup", assignmentRole: "preparation" },
      { sessionId: "pull", assignmentRole: "main" },
      { sessionId: "push", assignmentRole: "main" },
    ];

    expect(
      orderTrainingPlanSessionsForReading(sessions).map((session) => session.sessionId),
    ).toEqual(["lower", "pull", "push", "footvolley_warmup", "push_warmup"]);
  });
});
