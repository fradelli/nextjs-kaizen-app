import { describe, expect, it, vi } from "vitest";

import type { TrainingPlanSnapshot, TrainingSessionSnapshot } from "../domain/training-day.types";
import { getTrainingPlan } from "./get-training-plan";

const planVersionId = "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11";
const resolveWorkspace = () => ({ workspaceId: "00000000-0000-4000-8000-000000000001" });

function session(
  sessionId: string,
  assignmentRole: TrainingSessionSnapshot["assignmentRole"],
): TrainingSessionSnapshot {
  return {
    databaseId: `db-${sessionId}`,
    sessionId,
    name: sessionId,
    targetDurationMinutes: 30,
    shortDurationMinutes: null,
    intensity: null,
    notes: null,
    assignmentRole,
    compatiblePreparationSessionIds: [],
    exercises: [],
  };
}

function planWithWarmupFirst(): TrainingPlanSnapshot {
  return {
    databaseId: planVersionId,
    planId: "plan-v1",
    version: "1",
    sourceStatus: "active",
    sessions: [session("a_warmup", "preparation"), session("session-a", "main")],
  };
}

describe("getTrainingPlan", () => {
  it("reads one plan version with its name, its versions, and main workouts before warm-ups", async () => {
    const repository = {
      listTrainingPlans: vi.fn(async () => [
        {
          databaseId: planVersionId,
          planId: "plan-v1",
          name: "Força",
          version: "1",
          workoutCount: 1,
          active: false,
          current: false,
        },
        {
          databaseId: "newer",
          planId: "plan-v1",
          name: "Força",
          version: "2",
          workoutCount: 1,
          active: true,
          current: false,
        },
        {
          databaseId: "other",
          planId: "plan-v2",
          name: null,
          version: "9",
          workoutCount: 1,
          active: false,
          current: false,
        },
      ]),
      findTrainingPlanVersion: vi.fn(async () => ({ plan: planWithWarmupFirst(), active: false })),
    };

    const plan = await getTrainingPlan(
      { repository, environment: "local", resolveWorkspace },
      { planVersionId },
    );

    expect(repository.findTrainingPlanVersion).toHaveBeenCalledWith(
      planVersionId,
      "local",
      resolveWorkspace().workspaceId,
    );
    expect(plan).toMatchObject({
      id: planVersionId,
      planId: "plan-v1",
      name: "Força",
      version: "1",
      active: false,
      versions: [
        { id: "newer", version: "2", active: true },
        { id: planVersionId, version: "1", active: false },
      ],
    });
    expect(plan?.sessions.map((session) => session.sessionId)).toEqual(["session-a", "a_warmup"]);
  });

  it("returns null for an unknown ID and for a malformed one without reading the database", async () => {
    const repository = {
      listTrainingPlans: vi.fn(async () => []),
      findTrainingPlanVersion: vi.fn(async () => null),
    };

    await expect(
      getTrainingPlan({ repository, environment: "local", resolveWorkspace }, { planVersionId }),
    ).resolves.toBeNull();
    await expect(
      getTrainingPlan(
        { repository, environment: "local", resolveWorkspace },
        { planVersionId: "training_2026_09_v1" },
      ),
    ).resolves.toBeNull();
    expect(repository.findTrainingPlanVersion).toHaveBeenCalledTimes(1);
  });
});
