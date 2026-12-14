import { describe, expect, it, vi } from "vitest";

import { trainingPlanDetailFixture } from "../../../../tests/unit/fixtures/training-plan-detail.fixture";
import type { TrainingExerciseHistory } from "../domain/training-day.types";
import { getTrainingPlan } from "./get-training-plan";
import { getTrainingPlanWorkout } from "./get-training-plan-workout";

vi.mock("./get-training-plan", () => ({ getTrainingPlan: vi.fn() }));

const workspaceId = "00000000-0000-4000-8000-000000000001";
const planVersionId = "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11";

function history(overrides: Partial<TrainingExerciseHistory>): TrainingExerciseHistory {
  return {
    date: "2026-12-01",
    exerciseId: "t1-dip",
    unit: "repetitions",
    scope: "set",
    loadApplicable: false,
    sets: [],
    ...overrides,
  };
}

function dependencies(records: readonly TrainingExerciseHistory[] = []) {
  return {
    repository: { listTrainingPlans: vi.fn(), findTrainingPlanVersion: vi.fn() },
    history: { listTrainingExerciseHistory: vi.fn(async () => records) },
    environment: "local" as const,
    resolveWorkspace: () => ({ workspaceId }),
  };
}

describe("getTrainingPlanWorkout", () => {
  it("shapes a main workout like the workout screen, with empty sets and its suggested warm-up", async () => {
    vi.mocked(getTrainingPlan).mockResolvedValue(trainingPlanDetailFixture());
    const deps = dependencies([
      history({ date: "2026-12-02" }),
      history({ exerciseId: "t1-dip", unit: "seconds" }),
      history({ exerciseId: "t2-row" }),
    ]);

    const result = await getTrainingPlanWorkout(deps, { planVersionId, sessionId: "t1" });

    expect(deps.history.listTrainingExerciseHistory).toHaveBeenCalledWith(workspaceId, [
      "t1-dip",
      "t1-decline",
      "pre_t1-circles",
    ]);
    expect(result?.workout).toMatchObject({ role: "main", sessionId: "t1", name: "Push Workout" });
    const [dip, decline] = result!.workout.exercises;
    expect(dip).toMatchObject({ status: "pending", executionId: null, comment: null });
    expect(dip!.sets.map((set) => [set.setNumber, set.status, set.value])).toEqual([
      [1, "pending", null],
      [2, "pending", null],
      [3, "pending", null],
    ]);
    expect(dip!.history).toEqual([history({ date: "2026-12-02" })]);
    expect(decline!.sets).toHaveLength(2);
    expect(result?.warmup).toMatchObject({ role: "preparation", sessionId: "pre_t1" });
    expect(result?.warmup?.exercises[0]?.sets).toEqual([]);
  });

  it("reads a warm-up without another warm-up", async () => {
    vi.mocked(getTrainingPlan).mockResolvedValue(trainingPlanDetailFixture());

    const result = await getTrainingPlanWorkout(dependencies(), {
      planVersionId,
      sessionId: "pre_fv",
    });

    expect(result?.workout.role).toBe("preparation");
    expect(result?.warmup).toBeNull();
  });

  it("returns null for an unknown plan or workout", async () => {
    vi.mocked(getTrainingPlan).mockResolvedValue(null);
    expect(
      await getTrainingPlanWorkout(dependencies(), { planVersionId, sessionId: "t1" }),
    ).toBeNull();

    vi.mocked(getTrainingPlan).mockResolvedValue(trainingPlanDetailFixture());
    const deps = dependencies();
    expect(await getTrainingPlanWorkout(deps, { planVersionId, sessionId: "missing" })).toBeNull();
    expect(deps.history.listTrainingExerciseHistory).not.toHaveBeenCalled();
  });
});
