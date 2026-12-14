import { describe, expect, it, vi } from "vitest";

import {
  readTrainingSessionNames,
  trainingSessionName,
  withTrainingSessionName,
  withTrainingSessionNames,
} from "./training-session-names";

const plan = {
  planId: "strength",
  version: "1",
  trainingSessionDefinition_plan: [
    { sessionId: "push", name: "Push Workout" },
    { sessionId: "pull", name: "Pull Workout" },
  ],
};

describe("training session names", () => {
  it("reads the names of the workspace only, and none without a workspace", async () => {
    const findMany = vi.fn(async () => [
      { planId: "strength", sessionId: "push", name: "Treino A" },
    ]);
    const client = { trainingSessionName: { findMany } } as never;

    const names = await readTrainingSessionNames(client, "workspace-1");
    expect(findMany).toHaveBeenCalledWith({
      where: { workspaceId: "workspace-1" },
      select: { planId: true, sessionId: true, name: true },
    });
    expect(trainingSessionName(names, "strength", "push", "Push Workout")).toBe("Treino A");
    expect(trainingSessionName(names, "strength", "pull", "Pull Workout")).toBe("Pull Workout");
    expect(trainingSessionName(names, "other", "push", "Push")).toBe("Push");

    expect((await readTrainingSessionNames(client, undefined)).size).toBe(0);
    expect(findMany).toHaveBeenCalledOnce();
  });

  it("names the workouts of a plan and keeps the rest of the row", () => {
    const names = new Map([["strength\u0000push", "Treino A"]]);

    const named = withTrainingSessionNames(names, plan);
    expect(named.version).toBe("1");
    expect(named.trainingSessionDefinition_plan.map((session) => session.name)).toEqual([
      "Treino A",
      "Pull Workout",
    ]);
    expect(named.trainingSessionDefinition_plan[1]).toBe(plan.trainingSessionDefinition_plan[1]);
    expect(plan.trainingSessionDefinition_plan[0]!.name).toBe("Push Workout");
    expect(withTrainingSessionNames(new Map(), plan)).toBe(plan);
    expect(withTrainingSessionName(names, "strength", { sessionId: "push", name: "x" })).toEqual({
      sessionId: "push",
      name: "Treino A",
    });
  });
});
