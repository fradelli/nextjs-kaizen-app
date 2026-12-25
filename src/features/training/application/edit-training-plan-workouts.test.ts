import { describe, expect, it, vi } from "vitest";

import type { TrainingPlanComposition } from "../domain/training-plan-composition.types";
import { deleteTrainingWorkout, linkTrainingWarmup } from "./edit-training-plan-workouts";
import type { TrainingPlanCompositionRepository } from "./training-repository";

const key = "5b2e9c1a-7d34-4f60-8a1b-9c0d2e3f4a51";
const planVersionId = "8f0c2a61-6b1e-4c3d-9a57-2f4b1d0e9c11";
const workout = (id: string, role: "main" | "preparation", preparationIds: string[] = []) => ({
  id,
  role,
  name: id,
  targetDurationMinutes: 30,
  shortDurationMinutes: null,
  intensity: null,
  notes: null,
  preparationIds,
  exercises: [],
});
const composition: TrainingPlanComposition = {
  name: "Plano",
  workouts: [workout("a", "main", ["w"]), workout("b", "main"), workout("w", "preparation")],
};

function setup(active = false, name = composition.name, workouts = composition.workouts) {
  const repository = {
    findTrainingPlanExerciseOptions: vi.fn(async () => []),
    findTrainingPlanComposition: vi.fn(async () => ({
      planId: "3c9d7f0e-2a41-4b8e-9f6d-1e5a7b2c4d80",
      planVersionId,
      revision: 3,
      active,
      composition: { name, workouts },
    })),
    saveTrainingPlan: vi.fn(async () => ({ status: "saved" as const, planVersionId, revision: 4 })),
  } as unknown as TrainingPlanCompositionRepository;
  return {
    repository,
    dependencies: { repository, resolveWorkspace: () => ({ workspaceId: "ws" }) },
  };
}

const saved = (repository: TrainingPlanCompositionRepository) =>
  vi.mocked(repository.saveTrainingPlan).mock.calls[0]?.[0];

describe("deleteTrainingWorkout", () => {
  it("saves the composition without the workout and without its suggestions", async () => {
    const { repository, dependencies } = setup();
    await expect(
      deleteTrainingWorkout(dependencies, { planVersionId, sessionId: "w", idempotencyKey: key }),
    ).resolves.toEqual({ status: "saved" });
    expect(saved(repository)).toMatchObject({
      planId: "3c9d7f0e-2a41-4b8e-9f6d-1e5a7b2c4d80",
      expectedRevision: 3,
    });
    expect(
      saved(repository)?.composition.workouts.map((entry) => [entry.id, entry.preparationIds]),
    ).toEqual([
      ["a", []],
      ["b", []],
    ]);
  });

  it("changes an imported plan without a name and leaves it without one", async () => {
    const { repository, dependencies } = setup(false, "");
    await expect(
      deleteTrainingWorkout(dependencies, { planVersionId, sessionId: "w", idempotencyKey: key }),
    ).resolves.toEqual({ status: "saved" });
    expect(saved(repository)?.composition.name).toBe("");
    expect(saved(repository)).not.toHaveProperty("allowUnnamed");
  });

  it("refuses the active plan and an unknown workout without saving", async () => {
    const active = setup(true);
    await expect(
      deleteTrainingWorkout(active.dependencies, {
        planVersionId,
        sessionId: "a",
        idempotencyKey: key,
      }),
    ).resolves.toEqual({ status: "active_plan" });
    const unknown = setup();
    await expect(
      deleteTrainingWorkout(unknown.dependencies, {
        planVersionId,
        sessionId: "x",
        idempotencyKey: key,
      }),
    ).resolves.toEqual({ status: "not_found" });
    expect(active.repository.saveTrainingPlan).not.toHaveBeenCalled();
    expect(unknown.repository.saveTrainingPlan).not.toHaveBeenCalled();
  });
});

describe("linkTrainingWarmup", () => {
  const link = (
    dependencies: ReturnType<typeof setup>["dependencies"],
    sessionId: string,
    workoutId: string,
  ) =>
    linkTrainingWarmup(dependencies, { planVersionId, sessionId, workoutId, idempotencyKey: key });

  it("adds the warm-up to the suggestions of the main workout", async () => {
    const { repository, dependencies } = setup();
    await expect(link(dependencies, "w", "b")).resolves.toEqual({ status: "saved" });
    expect(saved(repository)?.composition.workouts[1]?.preparationIds).toEqual(["w"]);
  });

  it("puts the linked warm-up first, because starting suggests the first one", async () => {
    const { repository, dependencies } = setup(false, "Plano", [
      workout("a", "main", ["v", "w"]),
      workout("v", "preparation"),
      workout("w", "preparation"),
    ]);
    await expect(link(dependencies, "w", "a")).resolves.toEqual({ status: "saved" });
    expect(saved(repository)?.composition.workouts[0]?.preparationIds).toEqual(["w", "v"]);
  });

  it("changes nothing when already suggested, and refuses other roles or the active plan", async () => {
    const { repository, dependencies } = setup();
    await expect(link(dependencies, "w", "a")).resolves.toEqual({ status: "unchanged" });
    await expect(link(dependencies, "a", "b")).resolves.toEqual({ status: "not_found" });
    await expect(link(dependencies, "w", "w")).resolves.toEqual({ status: "not_found" });
    expect(repository.saveTrainingPlan).not.toHaveBeenCalled();
    await expect(link(setup(true).dependencies, "w", "b")).resolves.toEqual({
      status: "active_plan",
    });
  });

  it("reports a save conflict as a conflict", async () => {
    const { repository, dependencies } = setup();
    vi.mocked(repository.saveTrainingPlan).mockResolvedValueOnce({ status: "conflict" } as never);
    await expect(link(dependencies, "w", "b")).resolves.toEqual({ status: "conflict" });
  });
});
