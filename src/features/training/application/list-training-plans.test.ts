import { describe, expect, it, vi } from "vitest";

import type { TrainingPlanSummarySnapshot } from "../domain/training-day.types";
import { listTrainingPlans } from "./list-training-plans";

const workspaceId = "00000000-0000-4000-8000-000000000001";
const resolveWorkspace = () => ({ workspaceId });

const summary = (
  planId: string,
  version: string,
  active = false,
  name: string | null = null,
  current = false,
): TrainingPlanSummarySnapshot => ({
  databaseId: `${planId}@${version}`,
  planId,
  name,
  version,
  workoutCount: 3,
  active,
  current,
});

function repositoryWith(versions: readonly TrainingPlanSummarySnapshot[]) {
  return { listTrainingPlans: vi.fn(async () => versions), findTrainingPlanVersion: vi.fn() };
}

describe("listTrainingPlans", () => {
  it("shows each plan once, through its active or newest version, active first", async () => {
    const repository = repositoryWith([
      summary("performance_2026_08_v1", "1.0.0"),
      summary("training_2026_09_v1", "1.0.0", false, "Treino de força"),
      summary("performance_2026_08_v2", "2.1.0", true),
      summary("training_2026_09_v1", "1.10.0", false, "Treino de força"),
      summary("training_2026_09_v1", "1.9.0", false, "Treino de força"),
    ]);

    const plans = await listTrainingPlans({ repository, resolveWorkspace });

    expect(repository.listTrainingPlans).toHaveBeenCalledWith(workspaceId);
    expect(plans.map((plan) => `${plan.planId}@${plan.version}:${plan.active}`)).toEqual([
      "performance_2026_08_v2@2.1.0:true",
      "training_2026_09_v1@1.10.0:false",
      "performance_2026_08_v1@1.0.0:false",
    ]);
    expect(plans[1]).toEqual({
      id: "training_2026_09_v1@1.10.0",
      planId: "training_2026_09_v1",
      name: "Treino de força",
      version: "1.10.0",
      workoutCount: 3,
      active: false,
    });
  });

  it("shows the current composition of a plan saved in the app before its active one", async () => {
    const repository = repositoryWith([
      summary("training_2026_09_v1", "1.0.0", true),
      summary("training_2026_09_v1", "revision-2", false, "Treino de força", true),
      summary("training_2026_09_v1", "revision-1"),
    ]);

    const plans = await listTrainingPlans({ repository, resolveWorkspace });

    expect(plans.map((plan) => plan.id)).toEqual(["training_2026_09_v1@revision-2"]);
  });

  it("shows the active version of a plan even when a newer version exists", async () => {
    const repository = repositoryWith([
      summary("training_2026_09_v1", "1.0.0", true),
      summary("training_2026_09_v1", "1.1.0"),
    ]);

    const plans = await listTrainingPlans({ repository, resolveWorkspace });

    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({ version: "1.0.0", active: true, name: null });
  });
});

it("pins the main program and orders the others by creation time instead of UUID", async () => {
  const repository = repositoryWith([
    { ...summary("z", "1"), createdAt: 2 },
    { ...summary("m", "1", true), createdAt: 1 },
    { ...summary("a", "1"), createdAt: 3 },
  ]);
  expect((await listTrainingPlans({ repository, resolveWorkspace })).map((p) => p.planId)).toEqual([
    "m",
    "a",
    "z",
  ]);
});
