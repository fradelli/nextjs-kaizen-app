import { describe, expect, it, vi } from "vitest";

import type { TrainingPlanSummarySnapshot } from "../domain/training-day.types";
import { getActiveTrainingPlan } from "./get-active-training-plan";

const workspaceId = "00000000-0000-4000-8000-000000000001";
const strength = "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11";
const strengthSaved = "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c12";
const travel = "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c13";

function summary(
  databaseId: string,
  planId: string,
  overrides: Partial<TrainingPlanSummarySnapshot> = {},
): TrainingPlanSummarySnapshot {
  return {
    databaseId,
    planId,
    name: planId,
    version: "1",
    workoutCount: 1,
    active: false,
    current: false,
    ...overrides,
  };
}

function dependencies(versions: readonly TrainingPlanSummarySnapshot[]) {
  return {
    repository: {
      listTrainingPlans: vi.fn(async () => versions),
      findTrainingPlanVersion: vi.fn(async (id: string) => {
        const version = versions.find((candidate) => candidate.databaseId === id);
        if (!version) return null;
        const { databaseId, planId, active } = version;
        return {
          plan: {
            databaseId,
            planId,
            version: version.version,
            sourceStatus: "active" as const,
            sessions: [],
          },
          active,
        };
      }),
    },
    environment: "local" as const,
    resolveWorkspace: () => ({ workspaceId }),
  };
}

describe("getActiveTrainingPlan", () => {
  it("reads only the active plan, in the workspace resolved on the server", async () => {
    const deps = dependencies([
      summary(strength, "strength"),
      summary(travel, "travel", { active: true }),
    ]);

    await expect(getActiveTrainingPlan(deps)).resolves.toMatchObject({
      id: travel,
      name: "travel",
      active: true,
    });
    expect(deps.repository.findTrainingPlanVersion).toHaveBeenCalledOnce();
    expect(deps.repository.findTrainingPlanVersion).toHaveBeenCalledWith(
      travel,
      "local",
      workspaceId,
    );
  });

  it("reads the current composition of an active plan saved in the app", async () => {
    const deps = dependencies([
      summary(strength, "strength"),
      summary(strengthSaved, "strength", { version: "revision-1", active: true, current: true }),
    ]);

    await expect(getActiveTrainingPlan(deps)).resolves.toMatchObject({ id: strengthSaved });
  });

  it("returns null when no plan is active", async () => {
    const deps = dependencies([summary(strength, "strength")]);

    await expect(getActiveTrainingPlan(deps)).resolves.toBeNull();
    expect(deps.repository.findTrainingPlanVersion).not.toHaveBeenCalled();
  });

  it("returns null, as Plans marks none, while an earlier composition holds the activation", async () => {
    const deps = dependencies([
      summary(strength, "strength", { active: true }),
      summary(strengthSaved, "strength", { version: "revision-1", current: true }),
    ]);

    await expect(getActiveTrainingPlan(deps)).resolves.toBeNull();
  });
});
